import { randomUUID } from 'node:crypto'

import { afterAll, beforeAll, expect, test } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser } from './helpers'

type User = Awaited<ReturnType<typeof newUser>>

const org = { unclaimed: randomUUID(), managed: randomUUID() }
const call = {
  day30: randomUUID(),
  day31: randomUUID(),
  never: randomUUID(),
  managedOld: randomUUID(),
  sampleOld: randomUUID(),
  toClose: randomUUID(),
}
const city = `Vigencia ${randomUUID().slice(0, 6)}`
let admin: User
let owner: User

// Days count in Bogotá, like the rule.
const daysAgo = (n: number) => `((now() at time zone 'America/Bogota')::date - ${String(n)})`

const insertCall = (id: string, orgId: string, reviewed: string, sample = false) =>
  `insert into public.opportunities (id, org_id, title, description, cause, city, schedule_type, status, is_sample, source_url, reviewed_on)
   values ('${id}', '${orgId}', 'Convocatoria vigencia', 'Prueba', 'health', '${city}', 'recurring', 'published', ${String(sample)}, 'https://example.org/${id}', ${reviewed});`

beforeAll(async () => {
  admin = await newUser('review-admin')
  owner = await newUser('review-owner')
  adminSql(`insert into public.profiles (user_id, is_admin) values ('${admin.id}', true)
      on conflict (user_id) do update set is_admin = true;
    insert into public.organizations (id, name, legal_id, description, city, region, status, owner_user_id) values
      ('${org.unclaimed}', 'Org sin administrador', '1-5', 'x', '${city}', 'x', 'verified', null),
      ('${org.managed}', 'Org con administrador', '1-6', 'x', '${city}', 'x', 'verified', '${owner.id}');
    ${insertCall(call.day30, org.unclaimed, daysAgo(30))}
    ${insertCall(call.day31, org.unclaimed, daysAgo(31))}
    ${insertCall(call.never, org.unclaimed, 'null')}
    ${insertCall(call.managedOld, org.managed, daysAgo(400))}
    ${insertCall(call.sampleOld, org.unclaimed, daysAgo(400), true)}
    insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
      values ('${call.sampleOld}', now() + interval '5 days', now() + interval '6 days', 1);
    ${insertCall(call.toClose, org.unclaimed, daysAgo(0))}`)
})

afterAll(() => {
  adminSql(`delete from public.organizations where id in ('${org.unclaimed}', '${org.managed}')`)
  deleteCreatedUsers()
})

async function searchIds() {
  const { data, error } = await anon().rpc('search_opportunities', { p_city: city, p_limit: 200 })
  if (error) throw new Error(JSON.stringify(error))
  return data.map((r) => r.id)
}

async function publishedTotal() {
  const { data } = await anon().rpc('impact_summary')
  return (data as { published_opportunities: number }).published_opportunities
}

const review = (u: { client: User['client'] }, id: string, action: 'reviewed' | 'closed') =>
  u.client.rpc('admin_review_public_call', { p_id: id, p_action: action })

test('an unclaimed call shows for 30 days after its review, samples and managed ones always', async () => {
  const ids = await searchIds()
  expect(ids).toEqual(
    expect.arrayContaining([call.day30, call.managedOld, call.sampleOld, call.toClose]),
  )
  expect(ids).not.toContain(call.day31)
  expect(ids).not.toContain(call.never)
  // Its own page and the sitemap read the table directly.
  const { data } = await anon()
    .from('opportunities')
    .select('id')
    .in('id', [call.day30, call.day31])
  expect(data).toEqual([{ id: call.day30 }])
})

test('nobody but an admin can list, review or close calls', async () => {
  for (const u of [owner, { client: anon() }]) {
    expect((await u.client.rpc('admin_public_calls')).error).not.toBeNull()
    expect((await review(u, call.day31, 'reviewed')).error).not.toBeNull()
    expect((await review(u, call.toClose, 'closed')).error).not.toBeNull()
  }
  // Not even the administrator of the organization can set the date by hand.
  const { error } = await owner.client
    .from('opportunities')
    .update({ reviewed_on: '2026-01-01' })
    .eq('id', call.managedOld)
  expect(error).not.toBeNull()
})

test('the admin sees the calls that wait longest first', async () => {
  const { data, error } = await admin.client.rpc('admin_public_calls')
  if (error) throw new Error(JSON.stringify(error))
  const ours = data.filter((r) => (Object.values(call) as string[]).includes(r.id))
  expect(ours.map((r) => [r.id, r.visible])).toEqual([
    [call.never, false],
    [call.managedOld, true],
    [call.day31, false],
    [call.day30, true],
    [call.toClose, true],
  ])
  expect(ours[0]?.source_url).toBe(`https://example.org/${call.never}`)
})

test('marking a hidden call as reviewed brings it back, in search and in the impact count', async () => {
  const before = await publishedTotal()
  expect((await review(admin, call.day31, 'reviewed')).error).toBeNull()
  expect(await searchIds()).toContain(call.day31)
  expect(await publishedTotal()).toBe(before + 1)
})

test('closing a call takes it down without hiding it by moderation', async () => {
  expect((await review(admin, call.toClose, 'closed')).error).toBeNull()
  expect(await searchIds()).not.toContain(call.toClose)
  const [row] = JSON.parse(
    adminSql(`select status, hidden_at from public.opportunities where id = '${call.toClose}'`),
  ) as unknown[]
  expect(row).toEqual({ status: 'closed', hidden_at: null })
  expect((await review(admin, call.sampleOld, 'closed')).error).not.toBeNull()
})
