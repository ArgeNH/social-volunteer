import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminSql, deleteCreatedUsers, newUser } from './helpers'

type User = Awaited<ReturnType<typeof newUser>>

let owner: User
let orgId: string

function one(sql: string): string {
  const row = (JSON.parse(adminSql(sql)) as Record<string, string>[])[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

function makeOrg(ownerId: string, name: string): string {
  return one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status, verified_at)
     values ('${ownerId}', '${name}', '900123456-7', 'Prueba', 'Bogotá', 'Bogotá D.C.', 'verified', now())
     returning id`,
  )
}

// A 3-hour session; 'ended' finished yesterday, 'ongoing' started an hour ago.
function makeSession(when: 'ended' | 'ongoing', org = orgId): string {
  const start = when === 'ended' ? "now() - interval '1 day'" : "now() - interval '1 hour'"
  return one(
    `with o as (
       insert into public.opportunities
         (org_id, title, description, cause, is_remote, schedule_type, duration_hours, auto_approve, status)
       values ('${org}', 'Jornada de horas', 'Prueba', 'environment', true, 'one_off', 3, true, 'published')
       returning id)
     insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
     select id, ${start}, ${start} + interval '3 hours', 5 from o returning id`,
  )
}

// Started sessions take no applications, so tests insert them directly.
function makeApplication(volunteerId: string, session: string, status = 'approved'): string {
  return one(
    `insert into public.applications (session_id, volunteer_id, status)
     values ('${session}', '${volunteerId}', '${status}') returning id`,
  )
}

async function confirm(u: User, id: string, hours: number) {
  return u.client.rpc('confirm_hours', { p_id: id, p_hours: hours })
}

const orgIds: string[] = []

beforeAll(async () => {
  owner = await newUser('hoursowner')
  orgId = makeOrg(owner.id, 'Org horas')
  orgIds.push(orgId)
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

describe('confirmed hours', () => {
  test('the organization confirms hours of an ended session and the volunteer sees them', async () => {
    const v = await newUser('hoursvol')
    const app = makeApplication(v.id, makeSession('ended'))

    const { error } = await confirm(owner, app, 2.5)
    expect(error).toBeNull()

    const mine = await v.client.rpc('my_applications')
    expect(mine.data?.find((a) => a.id === app)?.hours).toBe(2.5)
  })
  test('hours can be corrected, and "did not attend" records zero', async () => {
    const v = await newUser('hourscorrect')
    const app = makeApplication(v.id, makeSession('ended'))
    expect((await confirm(owner, app, 3)).error).toBeNull()
    expect((await confirm(owner, app, 0)).error).toBeNull()

    const rows = await owner.client.rpc('org_applications', { p_org_id: orgId })
    const row = rows.data?.find((a) => a.id === app)
    expect(row?.hours).toBe(0)
    expect(row?.hours_confirmed_at).not.toBeNull()
  })

  test('refuses negative hours', async () => {
    const v = await newUser('hoursneg')
    const app = makeApplication(v.id, makeSession('ended'))
    expect((await confirm(owner, app, -1)).error).not.toBeNull()
  })

  test('refuses a session that has not ended', async () => {
    const v = await newUser('hoursongoing')
    const app = makeApplication(v.id, makeSession('ongoing'))
    const { error } = await confirm(owner, app, 1)
    expect(error?.message).toContain('hours_not_confirmable')
  })

  test('refuses pending, rejected and cancelled applications', async () => {
    const session = makeSession('ended')
    for (const status of ['pending', 'rejected', 'cancelled']) {
      const v = await newUser(`hours${status}`)
      const { error } = await confirm(owner, makeApplication(v.id, session, status), 1)
      expect(error?.message).toContain('hours_not_confirmable')
    }
  })

  test('another organization cannot confirm or see the hours', async () => {
    const other = await newUser('hoursother')
    orgIds.push(makeOrg(other.id, 'Otra org horas'))
    const v = await newUser('hoursvictim')
    const app = makeApplication(v.id, makeSession('ended'))

    const { error } = await confirm(other, app, 1)
    expect(error?.message).toContain('not_allowed')
    const seen = await other.client.rpc('org_applications', { p_org_id: orgId })
    expect(seen.error).not.toBeNull()
  })

  test('the volunteer cannot set their own hours', async () => {
    const v = await newUser('hoursself')
    const app = makeApplication(v.id, makeSession('ended'))

    expect((await confirm(v, app, 8)).error?.message).toContain('not_allowed')
    await v.client.from('applications').update({ hours: 8 }).eq('id', app)
    expect(
      one(`select coalesce(hours::text, 'none') from public.applications where id = '${app}'`),
    ).toBe('none')
  })
})
