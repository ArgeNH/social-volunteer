import { randomUUID } from 'node:crypto'

import { afterAll, describe, expect, test, vi } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser, serviceRole } from './helpers'

import { runDigest } from '@/features/digest/run-digest'
import { unsubscribeFromDigest } from '@/features/digest/unsubscribe'
import { createUnsubscribeToken } from '@/features/digest/unsubscribe-token'
import { ensureProfile } from '@/features/profile/ensure-profile'
import type { EmailMessage } from '@/lib/email'

vi.mock('server-only', () => ({}))

const SECRET = 'integration-digest-secret'
const createdOrgIds: string[] = []
const TEST_WEEK_NOW = new Date('2099-06-15T12:00:00-05:00') // 2099-W25

afterAll(() => {
  for (const orgId of createdOrgIds) {
    adminSql(`delete from public.organizations where id = '${orgId}'`)
  }
  deleteCreatedUsers()
})

async function createTestOrg(ownerId: string, opts: { verified: boolean; sample?: boolean }) {
  const sr = serviceRole()
  const { data: org, error } = await sr
    .from('organizations')
    .insert({
      owner_user_id: opts.sample ? null : ownerId,
      name: `Digest Org ${randomUUID().slice(0, 6)}`,
      legal_id: `NIT 900${String(Math.floor(100000 + Math.random() * 900000))}-1`,
      description: 'Organización de prueba.',
      city: 'Bogotá',
      region: 'Bogotá D.C.',
      country: 'CO',
      status: opts.verified ? 'verified' : 'pending',
      is_sample: opts.sample ?? false,
    })
    .select('id')
    .single()
  if (error) throw new Error(`org insert failed: ${JSON.stringify(error)}`)
  createdOrgIds.push(org.id)
  return org.id
}

async function createOppWithSession(
  orgId: string,
  opts: {
    title: string
    cause:
      | 'environment'
      | 'animals'
      | 'education'
      | 'health'
      | 'hunger_poverty'
      | 'equality_inclusion'
      | 'children_elderly'
      | 'emergencies'
    isRemote: boolean
    lat?: number
    lng?: number
    city?: string
    /** null creates no session. */
    daysFromNow: number | null
    isSample?: boolean
    hidden?: boolean
    sourceUrl?: string
  },
) {
  const sr = serviceRole()
  const { data: opp, error } = await sr
    .from('opportunities')
    .insert({
      org_id: orgId,
      title: opts.title,
      description: 'Descripción de prueba para resumen semanal.',
      cause: opts.cause,
      is_remote: opts.isRemote,
      lat: opts.isRemote ? null : (opts.lat ?? null),
      lng: opts.isRemote ? null : (opts.lng ?? null),
      city: opts.isRemote ? null : (opts.city ?? 'Bogotá'),
      region: 'Bogotá D.C.',
      country: 'CO',
      schedule_type: 'one_off',
      duration_hours: 2,
      status: 'published',
      is_sample: opts.isSample ?? false,
      source_url: opts.sourceUrl ?? null,
    })
    .select('id')
    .single()
  if (error) throw new Error(`opp insert failed: ${JSON.stringify(error)}`)

  if (opts.daysFromNow === null) return opp.id
  const start = new Date(Date.now() + opts.daysFromNow * 86_400_000)
  const end = new Date(start.getTime() + 2 * 3_600_000)
  const { error: sessErr } = await sr.from('opportunity_sessions').insert({
    opportunity_id: opp.id,
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    spots_total: 10,
  })
  if (sessErr) throw new Error(`session insert failed: ${JSON.stringify(sessErr)}`)
  if (opts.hidden) {
    adminSql(
      `update public.opportunities set status = 'closed', hidden_at = now() where id = '${opp.id}'`,
    )
  }
  return opp.id
}

describe('Weekly Digest integration', () => {
  test('digest_log and digest RPCs are locked down from anon and authenticated users', async () => {
    const u = await newUser('digest-rls')
    const anonClient = anon()

    const anonInsert = await anonClient
      .from('digest_log')
      .insert({ user_id: u.id, week_key: '2099-W25' })
    expect(anonInsert.error).not.toBeNull()

    const authInsert = await u.client
      .from('digest_log')
      .insert({ user_id: u.id, week_key: '2099-W25' })
    expect(authInsert.error).not.toBeNull()

    const authSelect = await u.client.from('digest_log').select('*')
    expect(authSelect.error).not.toBeNull()

    const rpcSub = await u.client.rpc('due_digest_subscribers', { p_week_key: '2099-W25' })
    expect(rpcSub.error).not.toBeNull()
  })

  test('selects opportunities by cause, 25 km earthdistance, remote-only fallback, and excludes sample/hidden/out-of-window', async () => {
    const owner = await newUser('digest-owner')
    const verifiedOrg = await createTestOrg(owner.id, { verified: true, sample: false })
    const sampleOrg = await createTestOrg(owner.id, { verified: true, sample: true })
    const tag = randomUUID().slice(0, 8)

    // Bogotá center: 4.6097, -74.0817
    const oppNear = await createOppWithSession(verifiedOrg, {
      title: `Near ${tag}`,
      cause: 'environment',
      isRemote: false,
      lat: 4.62,
      lng: -74.07,
      city: 'Bogotá',
      daysFromNow: 3,
    })
    const oppFar = await createOppWithSession(verifiedOrg, {
      title: `Far ${tag}`,
      cause: 'environment',
      isRemote: false,
      lat: 6.2442,
      lng: -75.5812,
      city: 'Medellín',
      daysFromNow: 2,
    })
    const oppRemotePublicCall = await createOppWithSession(verifiedOrg, {
      title: `Remote Call ${tag}`,
      cause: 'education',
      isRemote: true,
      daysFromNow: 4,
      sourceUrl: 'https://example.org/convocatoria',
    })
    const oppSample = await createOppWithSession(verifiedOrg, {
      title: `Sample ${tag}`,
      cause: 'environment',
      isRemote: true,
      daysFromNow: 1,
      isSample: true,
    })
    const oppSampleOrg = await createOppWithSession(sampleOrg, {
      title: `SampleOrg ${tag}`,
      cause: 'environment',
      isRemote: true,
      daysFromNow: 1,
    })
    const oppHidden = await createOppWithSession(verifiedOrg, {
      title: `Hidden ${tag}`,
      cause: 'environment',
      isRemote: true,
      daysFromNow: 1,
      hidden: true,
    })
    const oppTooFarInFuture = await createOppWithSession(verifiedOrg, {
      title: `Future ${tag}`,
      cause: 'environment',
      isRemote: true,
      daysFromNow: 25,
    })

    const oppUndated = await createOppWithSession(verifiedOrg, {
      title: `Undated ${tag}`,
      cause: 'environment',
      isRemote: true,
      daysFromNow: null,
      sourceUrl: 'https://example.org/convocatoria',
    })

    const sr = serviceRole()

    // User WITH Bogotá home city + causes [environment, education]
    const withCity = await sr.rpc('digest_opportunities_for_user', {
      p_favorite_causes: ['environment', 'education'],
      p_home_lat: 4.6097,
      p_home_lng: -74.0817,
      p_radius_km: 25,
      p_days: 14,
      p_limit: 20,
    })
    expect(withCity.error).toBeNull()
    const withCityIds = (withCity.data ?? []).map((r) => r.id)
    expect(withCityIds).toContain(oppNear)
    expect(withCityIds).toContain(oppRemotePublicCall)
    expect(withCityIds).not.toContain(oppFar)
    expect(withCityIds).not.toContain(oppSample)
    expect(withCityIds).not.toContain(oppSampleOrg)
    expect(withCityIds).not.toContain(oppHidden)
    expect(withCityIds).not.toContain(oppTooFarInFuture)
    expect(withCityIds).not.toContain(oppUndated)

    // User WITHOUT home city -> remote ONLY
    const withoutCity = await sr.rpc('digest_opportunities_for_user', {
      p_favorite_causes: ['environment', 'education'],
      p_radius_km: 25,
      p_days: 14,
      p_limit: 20,
    })
    expect(withoutCity.error).toBeNull()
    const withoutCityIds = (withoutCity.data ?? []).map((r) => r.id)
    expect(withoutCityIds).toContain(oppRemotePublicCall)
    expect(withoutCityIds).not.toContain(oppNear)
    expect(withoutCityIds).not.toContain(oppFar)
  })

  test('runDigest sends once per ISO week, skips opted-out users, and HMAC unsubscribe disables digest_opt_in', async () => {
    const owner = await newUser('digest-run-owner')
    const verifiedOrg = await createTestOrg(owner.id, { verified: true, sample: false })
    const tag = randomUUID().slice(0, 8)

    await createOppWithSession(verifiedOrg, {
      title: `Digest Opp ${tag}`,
      cause: 'animals',
      isRemote: true,
      daysFromNow: 3,
    })

    const optedIn = await newUser('digest-optin', 'Laura Digest')
    await ensureProfile(optedIn.client, { id: optedIn.id, name: 'Laura Digest' }, 'es')
    await optedIn.client
      .from('profiles')
      .update({ digest_opt_in: true, favorite_causes: ['animals'] })
      .eq('user_id', optedIn.id)

    const optedOut = await newUser('digest-optout', 'Pedro Out')
    await ensureProfile(optedOut.client, { id: optedOut.id, name: 'Pedro Out' }, 'es')
    await optedOut.client
      .from('profiles')
      .update({ digest_opt_in: false, favorite_causes: ['animals'] })
      .eq('user_id', optedOut.id)

    const sr = serviceRole()
    const sent: EmailMessage[] = []
    const send = (msg: EmailMessage) => {
      sent.push(msg)
      return Promise.resolve()
    }

    // First run in 2099-W25
    const first = await runDigest({
      db: sr,
      send,
      jobSecret: SECRET,
      now: TEST_WEEK_NOW,
      siteUrl: 'https://una-mano.example',
    })
    expect(first.weekKey).toBe('2099-W25')
    const lauraFirst = sent.filter((m) => m.to === optedIn.email)
    const pedroFirst = sent.filter((m) => m.to === optedOut.email)
    expect(lauraFirst).toHaveLength(1)
    expect(pedroFirst).toHaveLength(0)

    // Second run in the SAME ISO week: no duplicate sent to Laura
    sent.length = 0
    await runDigest({
      db: sr,
      send,
      jobSecret: SECRET,
      now: TEST_WEEK_NOW,
      siteUrl: 'https://una-mano.example',
    })
    expect(sent.filter((m) => m.to === optedIn.email)).toHaveLength(0)

    // Tampered token does NOT disable digest_opt_in
    const invalidRes = await unsubscribeFromDigest('bad.token', { db: sr, secret: SECRET })
    expect(invalidRes).toEqual({ ok: false, reason: 'invalid' })
    const stillOptedIn = await sr
      .from('profiles')
      .select('digest_opt_in')
      .eq('user_id', optedIn.id)
      .single()
    expect(stillOptedIn.data?.digest_opt_in).toBe(true)

    // Valid HMAC token disables digest_opt_in without a user session
    const validToken = createUnsubscribeToken(optedIn.id, SECRET)
    const validRes = await unsubscribeFromDigest(validToken, { db: sr, secret: SECRET })
    expect(validRes).toEqual({ ok: true })
    const afterUnsub = await sr
      .from('profiles')
      .select('digest_opt_in')
      .eq('user_id', optedIn.id)
      .single()
    expect(afterUnsub.data?.digest_opt_in).toBe(false)
  })
})
