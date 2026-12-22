import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser, serviceRole } from './helpers'

vi.mock('server-only', () => ({}))

type User = Awaited<ReturnType<typeof newUser>>

let owner: User
let orgId: string
let mainSession: string

// First column of the first row; adminSql returns every value as text.
function one(sql: string): string {
  const row = (JSON.parse(adminSql(sql)) as Record<string, string>[])[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

async function volunteer(tag: string, adult = true): Promise<User> {
  const u = await newUser(tag)
  adminSql(
    `insert into public.profiles (user_id, adult_confirmed_at)
     values ('${u.id}', ${adult ? 'now()' : 'null'})`,
  )
  return u
}

function makeSession(
  spots: number,
  opts: { auto?: boolean; status?: string; sample?: boolean; past?: boolean; org?: string } = {},
): string {
  const start = opts.past ? "now() - interval '1 day'" : "now() + interval '7 days'"
  return one(
    `with o as (
       insert into public.opportunities
         (org_id, title, description, cause, is_remote, schedule_type, duration_hours, auto_approve, status, is_sample)
       values ('${opts.org ?? orgId}', 'Jornada de prueba', 'Prueba', 'environment', true, 'one_off', 3,
         ${String(opts.auto ?? true)}, '${opts.status ?? 'published'}', ${String(opts.sample ?? false)})
       returning id)
     insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
     select id, ${start}, ${start} + interval '3 hours', ${String(spots)} from o returning id`,
  )
}

function makeOrg(ownerId: string, name: string, status = 'verified'): string {
  return one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status, verified_at)
     values ('${ownerId}', '${name}', '900123456-7', 'Prueba', 'Bogotá', 'Bogotá D.C.', '${status}', now())
     returning id`,
  )
}

async function apply(u: User, session: string, message?: string) {
  return u.client.rpc('apply_to_session', {
    p_session_id: session,
    ...(message ? { p_message: message } : {}),
  })
}

async function applyOk(u: User, session: string, message?: string) {
  const { data, error } = await apply(u, session, message)
  if (error) throw new Error(JSON.stringify(error))
  const row = data[0]
  if (!row) throw new Error('apply returned no row')
  return row
}

const orgIds: string[] = []

beforeAll(async () => {
  owner = await newUser('appowner')
  adminSql(
    `insert into public.profiles (user_id, locale, adult_confirmed_at) values ('${owner.id}', 'en', now())`,
  )
  orgId = makeOrg(owner.id, 'Org postulaciones')
  orgIds.push(orgId)
  mainSession = makeSession(2)
})

afterAll(() => {
  try {
    for (const id of orgIds) {
      adminSql(
        `delete from public.applications where session_id in (
           select s.id from public.opportunity_sessions s
           join public.opportunities o on o.id = s.opportunity_id where o.org_id = '${id}');
         delete from public.organizations where id = '${id}'`,
      )
    }
  } finally {
    deleteCreatedUsers()
  }
})

describe('applying', () => {
  test('auto approves until the session is full, then takes no more', async () => {
    const statuses = []
    for (const tag of ['v1', 'v2']) {
      statuses.push((await applyOk(await volunteer(tag), mainSession)).status)
    }
    expect(statuses).toEqual(['approved', 'approved'])
    expect((await apply(await volunteer('v3'), mainSession)).error?.message).toContain('no_spots')
  })

  test('concurrent applications never exceed spots', async () => {
    const s = makeSession(1)
    const [a, b] = [await volunteer('ca'), await volunteer('cb')]
    const results = await Promise.all([apply(a, s), apply(b, s)])
    expect(results.flatMap((r) => r.data ?? []).map((r) => r.status)).toEqual(['approved'])
    expect(results.map((r) => r.error?.message ?? '').join()).toContain('no_spots')
  })

  test('a date that filled up keeps who had applied and opens again with a spot', async () => {
    const s = makeSession(1, { auto: false })
    const [first, waiting, late] = [
      await volunteer('fill1'),
      await volunteer('fill2'),
      await volunteer('fill3'),
    ]
    const winner = await applyOk(first, s)
    const pending = await applyOk(waiting, s)
    await owner.client.rpc('decide_application', {
      p_id: winner.application_id,
      p_decision: 'approved',
    })
    expect((await apply(late, s)).error?.message).toContain('no_spots')

    // Who was waiting still sees it, is told so, and can leave; coming back is a new application.
    const { data: mine } = await waiting.client.rpc('my_applications')
    expect(mine?.map((r) => r.status)).toEqual(['pending'])
    expect((await apply(waiting, s)).error?.message).toContain('already_applied')
    const leave = await waiting.client.rpc('cancel_application', { p_id: pending.application_id })
    expect(leave.error).toBeNull()
    expect((await apply(waiting, s)).error?.message).toContain('no_spots')

    await first.client.rpc('cancel_application', { p_id: winner.application_id })
    expect((await applyOk(late, s)).status).toBe('pending')
  })

  test('adding spots opens a full date again', async () => {
    const s = makeSession(1)
    await applyOk(await volunteer('more1'), s)
    const second = await volunteer('more2')
    expect((await apply(second, s)).error?.message).toContain('no_spots')
    await owner.client.from('opportunity_sessions').update({ spots_total: 2 }).eq('id', s)
    expect((await applyOk(second, s)).status).toBe('approved')
  })

  test('requires adult confirmation', async () => {
    const minor = await volunteer('minor', false)
    const { data, error } = await apply(minor, makeSession(2))
    expect(data).toBeNull()
    expect(error?.message).toContain('adult_required')
  })

  test('rejects sample, draft, past, unverified and own-organization sessions', async () => {
    const v = await volunteer('rej')
    const pendingOrg = makeOrg((await newUser('pendingowner')).id, 'Org pendiente', 'pending')
    orgIds.push(pendingOrg)
    for (const s of [
      makeSession(2, { sample: true }),
      makeSession(2, { status: 'draft' }),
      makeSession(2, { past: true }),
      makeSession(2, { org: pendingOrg }),
    ]) {
      const { error } = await apply(v, s)
      expect(error?.message).toContain('session_not_open')
    }
    const own = await apply(owner, makeSession(2))
    expect(own.error?.message).toContain('own_organization')
    const count = one(
      `select count(*)::int as n from public.applications where volunteer_id in ('${v.id}', '${owner.id}')`,
    )
    expect(count).toBe('0')
  })

  test('rejects sessions of a verified organization without an owner', async () => {
    // Like the seeded public calls: nobody could review the application.
    const ownerless = one(
      `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status, verified_at)
       values (null, 'Org sin dueño', '900123456-7', 'Prueba', 'Bogotá', 'Bogotá D.C.', 'verified', now())
       returning id`,
    )
    orgIds.push(ownerless)
    const v = await volunteer('ownerless')
    const { error } = await apply(v, makeSession(2, { org: ownerless }))
    expect(error?.message).toContain('session_not_open')
  })

  test('a rejected volunteer cannot re-apply', async () => {
    const s = makeSession(2, { auto: false })
    const v = await volunteer('rejected')
    const app = await applyOk(v, s)
    expect(app.status).toBe('pending')
    const decided = await owner.client.rpc('decide_application', {
      p_id: app.application_id,
      p_decision: 'rejected',
    })
    expect(decided.error).toBeNull()
    const again = await apply(v, s)
    expect(again.error).not.toBeNull()
  })

  test('cancelling frees the spot and allows re-applying', async () => {
    const s = makeSession(1)
    const v = await volunteer('cancel')
    const other = await volunteer('waiting')
    const first = await applyOk(v, s)
    expect(first.status).toBe('approved')
    expect((await apply(other, s)).error?.message).toContain('no_spots')
    const before = await v.client
      .from('applications')
      .select('applied_at')
      .eq('id', first.application_id)
      .single()

    const cancelled = await v.client.rpc('cancel_application', { p_id: first.application_id })
    expect(cancelled.error).toBeNull()
    const spots = await anon().rpc('session_spots', { p_session_ids: [s] })
    expect(spots.data?.[0]?.approved).toBe(0)

    const again = await applyOk(v, s)
    expect(again).toMatchObject({ application_id: first.application_id, status: 'approved' })
    const after = await v.client
      .from('applications')
      .select('applied_at, decided_at')
      .eq('id', first.application_id)
      .single()
    expect(after.data?.applied_at).not.toBe(before.data?.applied_at)
    expect(after.data?.decided_at).toBeNull()
  })

  test('only the volunteer cancels', async () => {
    const s = makeSession(2)
    const v = await volunteer('cancelown')
    const app = await applyOk(v, s)
    const { error } = await owner.client.rpc('cancel_application', { p_id: app.application_id })
    expect(error).not.toBeNull()
  })

  test('cannot cancel once the session has started', async () => {
    const started = one(
      `with o as (
         insert into public.opportunities
           (org_id, title, description, cause, is_remote, schedule_type, duration_hours, auto_approve, status, is_sample)
         values ('${orgId}', 'Jornada en curso', 'Prueba', 'environment', true, 'one_off', 3, true, 'published', false)
         returning id)
       insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
       select id, now() - interval '30 minutes', now() + interval '2 hours', 5 from o returning id`,
    )
    const vApproved = await volunteer('started-approved')
    const vPending = await volunteer('started-pending')
    const approvedId = one(
      `insert into public.applications (session_id, volunteer_id, status)
       values ('${started}', '${vApproved.id}', 'approved') returning id`,
    )
    const pendingId = one(
      `insert into public.applications (session_id, volunteer_id, status)
       values ('${started}', '${vPending.id}', 'pending') returning id`,
    )

    const r1 = await vApproved.client.rpc('cancel_application', { p_id: approvedId })
    expect(r1.error?.message).toContain('session_started')
    expect(one(`select status from public.applications where id = '${approvedId}'`)).toBe(
      'approved',
    )

    const r2 = await vPending.client.rpc('cancel_application', { p_id: pendingId })
    expect(r2.error?.message).toContain('session_started')
    expect(one(`select status from public.applications where id = '${pendingId}'`)).toBe('pending')
  })

  test('cannot cancel an ended session with confirmed hours', async () => {
    const ended = makeSession(2, { past: true })
    const v = await volunteer('ended-hours')
    const appId = one(
      `insert into public.applications (session_id, volunteer_id, status)
       values ('${ended}', '${v.id}', 'approved') returning id`,
    )
    const confirmed = await owner.client.rpc('confirm_hours', { p_id: appId, p_hours: 3 })
    expect(confirmed.error).toBeNull()

    const { error } = await v.client.rpc('cancel_application', { p_id: appId })
    expect(error?.message).toContain('session_started')
    expect(one(`select status from public.applications where id = '${appId}'`)).toBe('approved')
    expect(one(`select hours::text from public.applications where id = '${appId}'`)).toBe('3.00')
  })
})

describe('organization side', () => {
  test('owner sees name and message, email only after approval', async () => {
    const s = makeSession(2, { auto: false })
    const v = await volunteer('seen')
    const app = await applyOk(v, s, 'Tengo experiencia')
    const pending = await owner.client.rpc('org_applications', { p_org_id: orgId })
    expect(pending.error).toBeNull()
    const row = pending.data?.find((r) => r.id === app.application_id)
    expect(row).toMatchObject({
      status: 'pending',
      message: 'Tengo experiencia',
      volunteer_name: 'Test seen',
      volunteer_email: null,
      session_id: s,
    })

    await owner.client.rpc('decide_application', {
      p_id: app.application_id,
      p_decision: 'approved',
    })
    const approved = await owner.client.rpc('org_applications', { p_org_id: orgId })
    expect(approved.data?.find((r) => r.id === app.application_id)).toMatchObject({
      status: 'approved',
      volunteer_email: v.email,
    })
  })

  test('another organization sees nothing', async () => {
    const otherOwner = await newUser('otherowner')
    orgIds.push(makeOrg(otherOwner.id, 'Otra org'))
    const { data, error } = await otherOwner.client.rpc('org_applications', { p_org_id: orgId })
    expect(error !== null || data.length === 0).toBe(true)
    const direct = await otherOwner.client.from('applications').select('id')
    expect(direct.data).toEqual([])
    // Nor can it decide them.
    const s = makeSession(2, { auto: false })
    const app = await applyOk(await volunteer('foreign'), s)
    const decided = await otherOwner.client.rpc('decide_application', {
      p_id: app.application_id,
      p_decision: 'approved',
    })
    expect(decided.error).not.toBeNull()
  })

  test('cannot approve without spots', async () => {
    const s = makeSession(1, { auto: false })
    const taken = await applyOk(await volunteer('full1'), s)
    const waiting = await applyOk(await volunteer('full2'), s)
    await owner.client.rpc('decide_application', {
      p_id: taken.application_id,
      p_decision: 'approved',
    })
    const { error } = await owner.client.rpc('decide_application', {
      p_id: waiting.application_id,
      p_decision: 'approved',
    })
    expect(error?.message).toContain('no_spots')
  })

  test('sessions with applications cannot be deleted, moved or shrunk below approved', async () => {
    const s = makeSession(2)
    await applyOk(await volunteer('lock1'), s)
    await applyOk(await volunteer('lock2'), s)
    const sessions = () => owner.client.from('opportunity_sessions')

    const del = await sessions().delete().eq('id', s)
    expect(del.error).not.toBeNull()
    const move = await sessions()
      .update({ starts_at: new Date(Date.now() + 9 * 86_400_000).toISOString() })
      .eq('id', s)
    expect(move.error).not.toBeNull()
    const shrink = await sessions().update({ spots_total: 1 }).eq('id', s)
    expect(shrink.error).not.toBeNull()
    const grow = await sessions().update({ spots_total: 5 }).eq('id', s)
    expect(grow.error).toBeNull()

    const { data } = await sessions().select('spots_total').eq('id', s).single()
    expect(data?.spots_total).toBe(5)
  })

  test('session_spots counts approved only, for anon', async () => {
    const waiting = await volunteer('uncounted')
    adminSql(`insert into public.applications (session_id, volunteer_id, status)
      values ('${mainSession}', '${waiting.id}', 'pending')`)
    const { data, error } = await anon().rpc('session_spots', { p_session_ids: [mainSession] })
    expect(error).toBeNull()
    expect(data).toEqual([{ session_id: mainSession, approved: 2 }])
  })

  test('application_recipients is denied to authenticated and returns owner and volunteer email and locale to service_role', async () => {
    const s = makeSession(2, { auto: false })
    const v = await volunteer('notify')
    const app = await applyOk(v, s)
    expect(app).toEqual({ application_id: app.application_id, status: 'pending' })
    const decided = await owner.client.rpc('decide_application', {
      p_id: app.application_id,
      p_decision: 'rejected',
    })
    expect(decided.error).toBeNull()
    expect(decided.data).toBe('rejected')

    for (const u of [owner, v]) {
      const denied = await u.client.rpc('application_recipients', {
        p_application_id: app.application_id,
      })
      expect(denied.data).toBeNull()
      expect(denied.error).not.toBeNull()
    }
    const { data, error } = await serviceRole().rpc('application_recipients', {
      p_application_id: app.application_id,
    })
    expect(error).toBeNull()
    expect(data).toEqual([
      expect.objectContaining({
        owner_email: owner.email,
        owner_locale: 'en',
        volunteer_email: v.email,
        volunteer_locale: 'es',
        volunteer_name: 'Test notify',
        opportunity_title: 'Jornada de prueba',
        org_name: 'Org postulaciones',
      }),
    ])
  })

  test('my_applications lists my own applications', async () => {
    const v = await volunteer('mine')
    const app = await applyOk(v, makeSession(2))
    const { data, error } = await v.client.rpc('my_applications')
    expect(error).toBeNull()
    expect(data).toEqual([
      expect.objectContaining({
        id: app.application_id,
        status: 'approved',
        org_name: 'Org postulaciones',
      }),
    ])
  })
})

describe('application emails', () => {
  test('a repeated kind/application/cycle is a duplicate and sends once', async () => {
    const { sendApplicationEmail } = await import('@/lib/email')
    const row = await applyOk(await volunteer('mail'), makeSession(2))
    const send = vi.fn(() => Promise.resolve())
    const input = {
      kind: 'received' as const,
      applicationId: row.application_id,
      cycle: '2026-01-01T00:00:00.000Z',
      to: 'owner@cerca.test',
      locale: 'es' as const,
      vars: {
        opportunityTitle: 'T',
        orgName: 'O',
        startsAt: '2026-01-01T10:00:00Z',
        url: 'http://x/es',
      },
    }
    const deps = { db: serviceRole(), send }
    expect(await sendApplicationEmail(input, deps)).toBe('sent')
    expect(await sendApplicationEmail(input, deps)).toBe('duplicate')
    expect(send).toHaveBeenCalledTimes(1)
  })
})

describe('due reminders', () => {
  test('due_reminders includes a session starting in 2 hours and one in 23.5 hours, not one in 25 hours or past ones', async () => {
    const at = (interval: string) =>
      one(
        `with o as (
           insert into public.opportunities
             (org_id, title, description, cause, is_remote, schedule_type, duration_hours, auto_approve, status, is_sample)
           values ('${orgId}', 'Recordatorio', 'Prueba', 'environment', true, 'one_off', 1, true, 'published', false)
           returning id)
         insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
         select id, now() + interval '${interval}', now() + interval '${interval}' + interval '1 hour', 5 from o returning id`,
      )
    const v = await volunteer('remind')
    const ids = new Map<string, string>()
    for (const interval of ['2 hours', '23.5 hours', '25 hours']) {
      ids.set(interval, (await applyOk(v, at(interval))).application_id)
    }
    // Past session: sessions with applications are locked, so insert the application directly.
    ids.set(
      'past',
      one(
        `insert into public.applications (session_id, volunteer_id, status)
         values ('${at('-1 hour')}', '${v.id}', 'approved') returning id`,
      ),
    )
    const { data, error } = await serviceRole().rpc('due_reminders')
    expect(error).toBeNull()
    const due = (data ?? []).map((r) => r.application_id)
    expect(due).toContain(ids.get('2 hours'))
    expect(due).toContain(ids.get('23.5 hours'))
    expect(due).not.toContain(ids.get('25 hours'))
    expect(due).not.toContain(ids.get('past'))

    const denied = await v.client.rpc('due_reminders')
    expect(denied.error).not.toBeNull()
  })
})
