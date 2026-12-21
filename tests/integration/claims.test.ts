import { randomUUID } from 'node:crypto'

import { afterAll, beforeAll, expect, test, vi } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser, serviceRole } from './helpers'

import { notifyClaimDecision } from '@/features/claims/notify'
import type { EmailMessage } from '@/lib/email'

vi.mock('server-only', () => ({}))

type User = Awaited<ReturnType<typeof newUser>>

const org = {
  main: randomUUID(),
  second: randomUUID(),
  race: randomUUID(),
  raceA: randomUUID(),
  raceB: randomUUID(),
  sample: randomUUID(),
  owned: randomUUID(),
  mail: randomUUID(),
}
const call = randomUUID()
let ana: User
let beto: User
let owner: User
let admin: User

const rows = (sql: string) => JSON.parse(adminSql(sql)) as Record<string, unknown>[]

const ask = (u: User, orgId: string, extra: object = {}) =>
  u.client.rpc('request_organization_claim', {
    p_org_id: orgId,
    p_role_title: 'Coordinación',
    p_legal_id: '900.123.456-7',
    p_email: 'Contacto@Example.org',
    ...extra,
  })
const decide = (u: User, id: string, decision: 'approved' | 'rejected', reason?: string) =>
  u.client.rpc('admin_decide_claim', {
    p_id: id,
    p_decision: decision,
    ...(reason === undefined ? {} : { p_reason: reason }),
  })
const claimed = async (u: User, orgId: string) => {
  const { data, error } = await ask(u, orgId)
  if (error) throw new Error(JSON.stringify(error))
  return data
}

beforeAll(async () => {
  ana = await newUser('claim-ana')
  beto = await newUser('claim-beto')
  owner = await newUser('claim-owner')
  admin = await newUser('claim-admin')
  const insert = (id: string, name: string, sample = false, ownerId?: string) =>
    `('${id}', '${name}', 'fuente: example.org', 'x', 'Cali', 'x', 'verified', ${String(sample)}, ${ownerId ? `'${ownerId}'` : 'null'})`
  adminSql(`insert into public.profiles (user_id, is_admin) values ('${admin.id}', true)
      on conflict (user_id) do update set is_admin = true;
    insert into public.profiles (user_id, adult_confirmed_at) values ('${beto.id}', now())
      on conflict (user_id) do update set adult_confirmed_at = now();
    insert into public.organizations (id, name, legal_id, description, city, region, status, is_sample, owner_user_id) values
      ${insert(org.main, 'Org reclamable')}, ${insert(org.second, 'Org segunda')},
      ${insert(org.race, 'Org carrera')}, ${insert(org.raceA, 'Org carrera A')}, ${insert(org.raceB, 'Org carrera B')},
      ${insert(org.sample, 'Org ejemplo', true)}, ${insert(org.owned, 'Org con dueño', false, owner.id)},
      ${insert(org.mail, 'Org correo')};
    insert into public.opportunities (id, org_id, title, description, cause, city, schedule_type, status, source_url, reviewed_on)
      values ('${call}', '${org.main}', 'Convocatoria', 'Prueba', 'health', 'Cali', 'one_off', 'published', 'https://example.org/v', now()::date);
    insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
      values ('${call}', now() + interval '5 days', now() + interval '6 days', 5)`)
})

afterAll(() => {
  adminSql(
    `delete from public.organizations where id in (${Object.values(org)
      .map((id) => `'${id}'`)
      .join(', ')})`,
  )
  deleteCreatedUsers()
})

test('only a signed-in person without an organization can claim an unclaimed one', async () => {
  const signedOut = await anon().rpc('request_organization_claim', {
    p_org_id: org.main,
    p_role_title: 'x x',
    p_legal_id: '900123',
    p_email: 'a@example.org',
  })
  expect(signedOut.error).not.toBeNull()
  expect((await ask(owner, org.main)).error?.message).toContain('has_organization')
  expect((await ask(ana, org.sample)).error?.message).toContain('not_claimable')
  expect((await ask(ana, org.owned)).error?.message).toContain('not_claimable')
  expect((await ask(ana, org.main, { p_legal_id: '¡no!' })).error).not.toBeNull()
})

test('one pending claim per person and organization, seen only by them and the admins', async () => {
  const id = await claimed(ana, org.main)
  expect((await ask(ana, org.main)).error?.message).toContain('already_pending')

  const mine = await ana.client.from('organization_claims').select('id, status, email')
  expect(mine.data).toEqual([{ id, status: 'pending', email: 'contacto@example.org' }])
  expect((await beto.client.from('organization_claims').select('id')).data).toEqual([])
  expect((await anon().from('organization_claims').select('id')).data ?? []).toEqual([])
  expect((await beto.client.rpc('admin_open_claims')).error).not.toBeNull()

  const { data } = await admin.client.rpc('admin_open_claims')
  expect(data?.find((c) => c.id === id)).toMatchObject({
    org_name: 'Org reclamable',
    role_title: 'Coordinación',
    account_email: ana.email,
  })
})

test('nobody can approve their own claim, nor write the table directly', async () => {
  const [mine] = (await ana.client.from('organization_claims').select('id')).data ?? []
  if (!mine) throw new Error('no claim')
  expect((await decide(ana, mine.id, 'approved')).error).not.toBeNull()
  await ana.client.from('organization_claims').update({ status: 'approved' }).eq('id', mine.id)
  expect(rows(`select status from public.organization_claims where id = '${mine.id}'`)).toEqual([
    { status: 'pending' },
  ])
  const direct = await ana.client.from('organization_claims').insert({
    organization_id: org.second,
    requester_id: beto.id,
    role_title: 'xx',
    legal_id: '900123',
    email: 'a@example.org',
  })
  expect(direct.error).not.toBeNull()
})

test('a rejection needs a reason, shows it, and allows asking again', async () => {
  const [mine] = (await ana.client.from('organization_claims').select('id')).data ?? []
  if (!mine) throw new Error('no claim')
  expect((await decide(admin, mine.id, 'rejected', '  ')).error).not.toBeNull()
  expect((await decide(admin, mine.id, 'rejected', 'No contestan')).error).toBeNull()
  const { data } = await ana.client.from('organization_claims').select('status, reason')
  expect(data).toEqual([{ status: 'rejected', reason: 'No contestan' }])
  expect((await decide(admin, mine.id, 'approved')).error?.message).toContain('not_pending')
  await claimed(ana, org.main)
})

test('approving hands over the organization and rejects the other claims', async () => {
  const betoClaim = await claimed(beto, org.main)
  const anaOther = await claimed(ana, org.second)
  const open = (await admin.client.rpc('admin_open_claims')).data ?? []
  const anaClaim = open.find((c) => c.organization_id === org.main && c.account_email === ana.email)
  if (!anaClaim) throw new Error('no claim')

  expect((await decide(admin, anaClaim.id, 'approved')).error).toBeNull()

  expect(
    rows(
      `select owner_user_id, legal_id, status from public.organizations where id = '${org.main}'`,
    ),
  ).toEqual([{ owner_user_id: ana.id, legal_id: '900.123.456-7', status: 'verified' }])
  expect((await ana.client.from('org_members').select('org_id, role')).data).toEqual([
    { org_id: org.main, role: 'owner' },
  ])
  const lost = await beto.client
    .from('organization_claims')
    .select('status, reason')
    .eq('id', betoClaim)
  expect(lost.data).toEqual([{ status: 'rejected', reason: 'other_approved' }])
  // One organization per account is checked again when deciding.
  expect((await decide(admin, anaOther, 'approved')).error?.message).toContain('has_organization')
  // The new administrator can edit the calls that were transcribed.
  const edit = await ana.client
    .from('opportunities')
    .update({ title: 'Convocatoria corregida' })
    .eq('id', call)
    .select('title')
  expect(edit.data).toEqual([{ title: 'Convocatoria corregida' }])
})

test('applications stay closed while the call links to its own site', async () => {
  const [session] = rows(
    `select id from public.opportunity_sessions where opportunity_id = '${call}'`,
  )
  const { error } = await beto.client.rpc('apply_to_session', {
    p_session_id: String(session?.id),
  })
  expect(error?.message).toContain('session_not_open')
})

test('two approvals at once leave one administrator', async () => {
  const [one, two] = [await newUser('claim-one'), await newUser('claim-two')]
  const ids = [await claimed(one, org.race), await claimed(two, org.race)]
  const results = await Promise.all(ids.map((id) => decide(admin, id, 'approved')))
  expect(results.filter((r) => r.error === null)).toHaveLength(1)
  expect(rows(`select count(*) as n from public.org_members where org_id = '${org.race}'`)).toEqual(
    [{ n: '1' }],
  )
})

test('one person approved for two organizations at once gets only one', async () => {
  const caro = await newUser('claim-caro')
  const ids = [await claimed(caro, org.raceA), await claimed(caro, org.raceB)]
  const results = await Promise.all(ids.map((id) => decide(admin, id, 'approved')))
  expect(results.filter((r) => r.error === null)).toHaveLength(1)
  expect(
    rows(`select count(*) as n from public.organizations where owner_user_id = '${caro.id}'`),
  ).toEqual([{ n: '1' }])
})

test('everyone whose claim was decided gets one email, in their language', async () => {
  const [first, winner, loser] = [
    await newUser('claim-first'),
    await newUser('claim-winner'),
    await newUser('claim-loser'),
  ]
  adminSql(`insert into public.profiles (user_id, locale) values ('${loser.id}', 'en')
    on conflict (user_id) do update set locale = 'en'`)
  const sent: EmailMessage[] = []
  const deps = {
    db: serviceRole(),
    send: (m: EmailMessage) => {
      sent.push(m)
      return Promise.resolve()
    },
  }

  const early = await claimed(first, org.mail)
  // Not decided yet: nothing to say.
  await notifyClaimDecision(early, deps)
  expect(sent).toEqual([])
  await decide(admin, early, 'rejected', 'No contestan')
  await notifyClaimDecision(early, deps)
  expect(sent.map((m) => m.to)).toEqual([first.email])
  expect(sent[0]?.text).toContain('Motivo: No contestan')
  expect(sent[0]?.text).toContain(`/es/organizaciones/${org.mail}/administrar`)

  const won = await claimed(winner, org.mail)
  await claimed(loser, org.mail)
  await decide(admin, won, 'approved')
  await notifyClaimDecision(won, deps)
  await notifyClaimDecision(won, deps)
  const last = sent.slice(1)
  expect(last.map((m) => m.to).sort()).toEqual([winner.email, loser.email].sort())
  expect(last.find((m) => m.to === winner.email)?.text).toContain('/es/organizacion')
  expect(last.find((m) => m.to === loser.email)?.text).toContain("another person's request")
})

test('a failed email leaves the decision in place and its error in the log', async () => {
  const quiet = vi.spyOn(console, 'error').mockReturnValue()
  const dora = await newUser('claim-dora')
  const id = await claimed(dora, org.second)
  await decide(admin, id, 'rejected', 'No contestan')
  await notifyClaimDecision(id, {
    db: serviceRole(),
    send: () => Promise.reject(new Error('SES down')),
  })
  expect(quiet).toHaveBeenCalled()
  quiet.mockRestore()
  expect(
    rows(`select c.status, l.sent_at, l.error from public.organization_claims c
      join public.email_log l on l.claim_id = c.id where c.id = '${id}'`),
  ).toEqual([{ status: 'rejected', sent_at: null, error: 'SES down' }])
})

test('only the server reads who gets the emails', async () => {
  const { error } = await admin.client.rpc('claim_decision_recipients', {
    p_claim_id: randomUUID(),
  })
  expect(error).not.toBeNull()
})
