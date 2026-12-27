import { randomUUID } from 'node:crypto'

import { afterAll, beforeAll, expect, test } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser } from './helpers'

type User = Awaited<ReturnType<typeof newUser>>

const org = { mine: randomUUID(), other: randomUUID() }
const opp = { call: randomUUID(), bare: randomUUID(), noDate: randomUUID(), hidden: randomUUID() }
let owner: User
let stranger: User
let member: User
let volunteer: User

const rows = (sql: string) => JSON.parse(adminSql(sql)) as Record<string, unknown>[]
const activate = (u: Pick<User, 'client'>, id: string) =>
  u.client.rpc('receive_applications_here', { p_id: id })
const source = (id: string) =>
  rows(`select source_url from public.opportunities where id = '${id}'`)[0]?.source_url
const sessionOf = (id: string) =>
  rows(`select id from public.opportunity_sessions where opportunity_id = '${id}'`)[0]?.id as string
const apply = () => volunteer.client.rpc('apply_to_session', { p_session_id: sessionOf(opp.call) })

beforeAll(async () => {
  owner = await newUser('here-owner')
  stranger = await newUser('here-stranger')
  member = await newUser('here-member')
  volunteer = await newUser('here-volunteer')
  const url = "'https://example.org/v', now()::date"
  adminSql(`insert into public.profiles (user_id, adult_confirmed_at) values ('${volunteer.id}', now())
      on conflict (user_id) do update set adult_confirmed_at = now();
    insert into public.organizations (id, name, legal_id, description, city, region, status, owner_user_id) values
      ('${org.mine}', 'Org que recibe', '900.1', 'x', 'Cali', 'x', 'verified', '${owner.id}'),
      ('${org.other}', 'Org ajena', '900.2', 'x', 'Cali', 'x', 'verified', '${stranger.id}');
    insert into public.org_members (org_id, user_id, role) values
      ('${org.mine}', '${member.id}', 'member'),
      ('${org.mine}', '${owner.id}', 'owner'), ('${org.other}', '${stranger.id}', 'owner')
      on conflict (org_id, user_id) do nothing;
    insert into public.opportunities (id, org_id, title, description, cause, city, lat, lng, min_age,
        duration_hours, schedule_type, status, hidden_at, source_url, reviewed_on) values
      ('${opp.call}', '${org.mine}', 'Completa', 'Prueba', 'health', 'Cali', 3.4, -76.5, 18, 3, 'one_off', 'published', null, ${url}),
      ('${opp.bare}', '${org.mine}', 'Sin datos', 'Prueba', 'health', 'Cali', null, null, 14, null, 'one_off', 'published', null, ${url}),
      ('${opp.noDate}', '${org.mine}', 'Fecha pasada', 'Prueba', 'health', 'Cali', 3.4, -76.5, 18, 3, 'one_off', 'published', null, ${url}),
      ('${opp.hidden}', '${org.mine}', 'Oculta', 'Prueba', 'health', 'Cali', 3.4, -76.5, 18, 3, 'one_off', 'closed', now(), ${url});
    insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total) values
      ('${opp.call}', now() + interval '5 days', now() + interval '5 days 3 hours', 20),
      ('${opp.noDate}', now() - interval '5 days', now() - interval '4 days', 20)`)
})

afterAll(() => {
  const mine = `(select id from public.opportunities where org_id = '${org.mine}')`
  adminSql(`delete from public.certificates where opportunity_id in ${mine};
    delete from public.applications where session_id in
      (select id from public.opportunity_sessions where opportunity_id in ${mine});
    delete from public.organizations where id in ('${org.mine}', '${org.other}')`)
  deleteCreatedUsers()
})

test('only the administrator of the organization can turn it on', async () => {
  for (const u of [stranger, member, volunteer, { client: anon() }])
    expect((await activate(u, opp.call)).error).not.toBeNull()
  // Nor by writing the link directly, which would skip the requirements.
  await owner.client.from('opportunities').update({ source_url: null }).eq('id', opp.call)
  expect(source(opp.call)).toBe('https://example.org/v')
})

test('says what is missing, and nothing changes until it is complete', async () => {
  expect((await activate(owner, opp.bare)).data).toEqual([
    'sessions',
    'duration_hours',
    'min_age',
    'lat',
  ])
  expect((await activate(owner, opp.noDate)).data).toEqual(['sessions'])
  expect(source(opp.bare)).toBe('https://example.org/v')
  expect((await activate(owner, opp.hidden)).error).not.toBeNull()
})

test('transcribed dates do not count until the organization confirms every one', async () => {
  expect((await activate(owner, opp.call)).data).toEqual(['spots'])
  const extra = await owner.client.from('opportunity_sessions').insert({
    opportunity_id: opp.call,
    starts_at: new Date(Date.now() + 9 * 86_400_000).toISOString(),
    ends_at: new Date(Date.now() + 9.1 * 86_400_000).toISOString(),
    spots_total: 2,
  })
  expect(extra.error).toBeNull()
  // The transcribed one would open with a number of spots nobody confirmed.
  expect((await activate(owner, opp.call)).data).toEqual(['spots'])
  await owner.client
    .from('opportunity_sessions')
    .delete()
    .eq('opportunity_id', opp.call)
    .eq('spots_total', 2)
})

test('applications go from refused to approved, hours, certificate and review', async () => {
  expect((await apply()).error?.message).toContain('session_not_open')

  // Saving the same number of spots confirms them.
  const session = sessionOf(opp.call)
  await owner.client.from('opportunity_sessions').update({ spots_total: 20 }).eq('id', session)
  expect((await apply()).error?.message).toContain('session_not_open')
  expect(await activate(owner, opp.call)).toMatchObject({ data: [], error: null })
  expect(source(opp.call)).toBeNull()
  expect((await activate(owner, opp.call)).error).not.toBeNull()

  const applied = await apply()
  expect(applied.error).toBeNull()
  const id = applied.data?.[0]?.application_id ?? ''
  const approved = await owner.client.rpc('decide_application', {
    p_id: id,
    p_decision: 'approved',
  })
  expect(approved.error).toBeNull()
  adminSql(`begin;
    alter table public.opportunity_sessions disable trigger user;
    update public.opportunity_sessions set starts_at = now() - interval '5 hours', ends_at = now() - interval '2 hours'
      where id = '${session}';
    alter table public.opportunity_sessions enable trigger user;
    commit;`)
  expect((await owner.client.rpc('confirm_hours', { p_id: id, p_hours: 3 })).error).toBeNull()
  const certificate = await volunteer.client.rpc('issue_certificate', {
    p_opportunity_id: opp.call,
  })
  expect(certificate.data).toMatch(/^[A-Z0-9]+$/)
  const review = await volunteer.client.rpc('save_review', {
    p_org_id: org.mine,
    p_rating: 5,
    p_comment: 'Todo bien',
  })
  expect(review.error).toBeNull()
})
