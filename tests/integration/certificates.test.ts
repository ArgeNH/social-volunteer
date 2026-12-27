import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser } from './helpers'

type User = Awaited<ReturnType<typeof newUser>>

let owner: User
let orgId: string

function one(sql: string): string {
  const row = (JSON.parse(adminSql(sql)) as Record<string, string>[])[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

function makeOpportunity(): string {
  return one(
    `insert into public.opportunities
       (org_id, title, description, cause, is_remote, schedule_type, duration_hours, auto_approve, status)
     values ('${orgId}', 'Jornada certificada', 'Prueba', 'environment', true, 'recurring', 3, true, 'published')
     returning id`,
  )
}

// An approved application to a session of the opportunity that ended `daysAgo` days ago.
function makeApplication(volunteerId: string, opportunityId: string, daysAgo: number): string {
  return one(
    `with s as (
       insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
       values ('${opportunityId}', now() - interval '${String(daysAgo)} days',
               now() - interval '${String(daysAgo)} days' + interval '3 hours', 5)
       returning id)
     insert into public.applications (session_id, volunteer_id, status)
     select id, '${volunteerId}', 'approved' from s returning id`,
  )
}

async function confirm(id: string, hours: number) {
  const { error } = await owner.client.rpc('confirm_hours', { p_id: id, p_hours: hours })
  expect(error).toBeNull()
}

async function issue(u: User, opportunityId: string) {
  return u.client.rpc('issue_certificate', { p_opportunity_id: opportunityId })
}

async function verify(code: string) {
  const { data, error } = await anon().rpc('verify_certificate', { p_code: code })
  expect(error).toBeNull()
  return data ?? []
}

beforeAll(async () => {
  owner = await newUser('certowner')
  orgId = one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status, verified_at)
     values ('${owner.id}', 'Org certificados', '900123456-7', 'Prueba', 'Bogotá', 'Bogotá D.C.', 'verified', now())
     returning id`,
  )
})

afterAll(() => {
  try {
    adminSql(
      `delete from public.certificates where opportunity_id in (
         select id from public.opportunities where org_id = '${orgId}');
       delete from public.applications where session_id in (
         select s.id from public.opportunity_sessions s
         join public.opportunities o on o.id = s.opportunity_id where o.org_id = '${orgId}');
       delete from public.organizations where id = '${orgId}'`,
    )
  } finally {
    deleteCreatedUsers()
  }
})

describe('certificates', () => {
  test('issues a certificate that anyone can verify with only the agreed fields', async () => {
    const v = await newUser('certvol')
    const opp = makeOpportunity()
    await confirm(makeApplication(v.id, opp, 3), 2)
    await confirm(makeApplication(v.id, opp, 1), 3)
    await confirm(makeApplication(v.id, opp, 2), 0) // a no-show date is not a participation date

    const { data: code, error } = await issue(v, opp)
    expect(error).toBeNull()
    expect(code).toMatch(/^[A-Z0-9]{8,}$/)

    const rows = await verify(code ?? '')
    expect(rows).toHaveLength(1)
    const cert = rows[0]
    expect(Object.keys(cert ?? {}).sort()).toEqual(
      [
        'code',
        'issued_at',
        'opportunity_title',
        'org_name',
        'session_dates',
        'total_hours',
        'volunteer_name',
      ].sort(),
    )
    expect(cert?.volunteer_name).toBe('Test certvol')
    expect(cert?.opportunity_title).toBe('Jornada certificada')
    expect(cert?.org_name).toBe('Org certificados')
    expect(cert?.total_hours).toBe(5)
    expect(cert?.session_dates).toHaveLength(2)
    expect(JSON.stringify(cert)).not.toContain(v.email)
  })

  test('the certificate carries the full account name, not the display name', async () => {
    const v = await newUser('certname')
    adminSql(
      `insert into public.profiles (user_id, display_name) values ('${v.id}', 'Apodo')
       on conflict (user_id) do update set display_name = 'Apodo'`,
    )
    const opp = makeOpportunity()
    await confirm(makeApplication(v.id, opp, 1), 2)

    const code = (await issue(v, opp)).data ?? ''
    expect((await verify(code))[0]?.volunteer_name).toBe('Test certname')
  })

  test('asking again with unchanged hours returns the same certificate', async () => {
    const v = await newUser('certreuse')
    const opp = makeOpportunity()
    await confirm(makeApplication(v.id, opp, 1), 2)

    const first = await issue(v, opp)
    const second = await issue(v, opp)
    expect(second.error).toBeNull()
    expect(second.data).toBe(first.data)
  })

  test('a correction issues a new code and the old one keeps its snapshot', async () => {
    const v = await newUser('certfix')
    const opp = makeOpportunity()
    const app = makeApplication(v.id, opp, 1)
    await confirm(app, 3)
    const old = (await issue(v, opp)).data ?? ''

    await confirm(app, 1)
    const fresh = (await issue(v, opp)).data ?? ''

    expect(fresh).not.toBe(old)
    expect((await verify(old))[0]?.total_hours).toBe(3)
    expect((await verify(fresh))[0]?.total_hours).toBe(1)
  })

  test('zero or unconfirmed hours give no certificate', async () => {
    const v = await newUser('certzero')
    const zero = makeOpportunity()
    await confirm(makeApplication(v.id, zero, 1), 0)
    const unconfirmed = makeOpportunity()
    makeApplication(v.id, unconfirmed, 1)

    expect((await issue(v, zero)).error?.message).toContain('no_hours')
    expect((await issue(v, unconfirmed)).error?.message).toContain('no_hours')
  })

  test('anonymous users cannot issue, and an unknown code verifies nothing', async () => {
    const { error } = await anon().rpc('issue_certificate', { p_opportunity_id: makeOpportunity() })
    expect(error).not.toBeNull()
    expect(await verify('NOEXISTE0000')).toEqual([])
  })

  test('certificates cannot be read or written directly', async () => {
    const v = await newUser('certdirect')
    const opp = makeOpportunity()
    await confirm(makeApplication(v.id, opp, 1), 2)
    await issue(v, opp)

    const { data } = await v.client.from('certificates').select('*')
    expect(data ?? []).toEqual([])
    await v.client.from('certificates').update({ total_hours: 99 }).eq('volunteer_id', v.id)
    expect(
      one(`select max(total_hours)::text from public.certificates where volunteer_id = '${v.id}'`),
    ).toBe('2.00')
  })
})
