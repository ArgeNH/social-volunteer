import { afterAll, beforeAll, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { adminSql, deleteCreatedUsers, newUser, serviceRole } from './helpers'

import { notifyApplication } from '@/features/applications/notify'
import type { EmailMessage } from '@/lib/email'

type User = Awaited<ReturnType<typeof newUser>>

let owner: User
let orgId: string
const sent: EmailMessage[] = []
const deps = {
  db: serviceRole(),
  send: (m: EmailMessage) => {
    sent.push(m)
    return Promise.resolve()
  },
}
const failing = { ...deps, send: () => Promise.reject(new Error('SES down')) }

const rows = (sql: string) => JSON.parse(adminSql(sql)) as Record<string, string>[]

function one(sql: string): string {
  const row = rows(sql)[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

async function volunteer(tag: string, locale: string): Promise<User> {
  const user = await newUser(tag, `Ana ${tag}`)
  adminSql(
    `insert into public.profiles (user_id, locale, adult_confirmed_at)
     values ('${user.id}', '${locale}', now())`,
  )
  return user
}

function makeOpportunity(title: string, auto = false): { id: string; session: string } {
  const id = one(
    `insert into public.opportunities
       (org_id, title, description, cause, is_remote, schedule_type, duration_hours, auto_approve, status)
     values ('${orgId}', '${title}', 'Prueba', 'environment', true, 'one_off', 3, ${String(auto)}, 'published')
     returning id`,
  )
  const session = one(
    `insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
     values ('${id}', '2027-06-15T15:00:00Z', '2027-06-15T18:00:00Z', 5) returning id`,
  )
  return { id, session }
}

async function apply(user: User, session: string): Promise<string> {
  const { data, error } = await user.client.rpc('apply_to_session', { p_session_id: session })
  const id = data?.[0]?.application_id
  if (error || !id) throw new Error(JSON.stringify(error))
  return id
}

/** Cancels as the volunteer and gives the status the application had. */
async function cancel(user: User, id: string) {
  const { data, error } = await user.client.rpc('cancel_application', { p_id: id })
  if (error) throw new Error(JSON.stringify(error))
  return data
}

beforeAll(async () => {
  vi.stubEnv('SITE_URL', 'https://example.org')
  owner = await newUser('appmail-owner')
  adminSql(`insert into public.profiles (user_id, locale) values ('${owner.id}', 'en')
    on conflict (user_id) do update set locale = 'en'`)
  orgId = one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status, verified_at)
     values ('${owner.id}', 'Org correos', '900123456-7', 'Prueba', 'Bogotá', 'Bogotá D.C.', 'verified', now())
     returning id`,
  )
})

afterAll(() => {
  vi.unstubAllEnvs()
  try {
    adminSql(
      `delete from public.applications where session_id in (
         select s.id from public.opportunity_sessions s
         join public.opportunities o on o.id = s.opportunity_id where o.org_id = '${orgId}');
       delete from public.organizations where id = '${orgId}'`,
    )
  } finally {
    deleteCreatedUsers()
  }
})

test('a volunteer hears once that their application is pending, also after a failure', async () => {
  const { session } = makeOpportunity('Siembra pendiente')
  const ana = await volunteer('appmail-ana', 'es')
  const id = await apply(ana, session)

  const quiet = vi.spyOn(console, 'error').mockReturnValue()
  await notifyApplication(id, ['received', 'application_pending'], { deps: failing })
  expect(quiet).toHaveBeenCalled()
  quiet.mockRestore()

  sent.length = 0
  await notifyApplication(id, ['received', 'application_pending'], { deps })
  await notifyApplication(id, ['received', 'application_pending'], { deps })
  expect(sent.map((m) => [m.to, m.subject])).toEqual([
    [owner.email, 'New application to Siembra pendiente'],
    [ana.email, 'Recibimos tu postulación a Siembra pendiente'],
  ])
  expect(sent[1]?.text).toContain('15 de junio de 2027')
  expect(sent[1]?.text).toMatch(/https:\/\/example\.org\/es\/mis-postulaciones$/)

  // Applying again is the same application.
  await cancel(ana, id)
  expect(await apply(ana, session)).toBe(id)
  sent.length = 0
  await notifyApplication(id, ['application_pending'], { deps })
  expect(sent).toEqual([])
})

test('the owner hears of a cancellation and of applying again, without the email of the volunteer', async () => {
  const { id: opportunityId, session } = makeOpportunity('Siembra cancelada')
  const ben = await volunteer('appmail-ben', 'es')
  const id = await apply(ben, session)
  await notifyApplication(id, ['received'], { deps })
  expect(await cancel(ben, id)).toBe('pending')

  const quiet = vi.spyOn(console, 'error').mockReturnValue()
  await notifyApplication(id, ['volunteer_cancelled'], { deps: failing })
  quiet.mockRestore()
  sent.length = 0
  await notifyApplication(id, ['volunteer_cancelled'], { deps })
  await notifyApplication(id, ['volunteer_cancelled'], { deps })
  expect(sent.map((m) => [m.to, m.subject])).toEqual([
    [owner.email, 'Ana appmail-ben canceled: Siembra cancelada'],
  ])
  expect(sent[0]?.text).toContain('June 15, 2027')
  expect(sent[0]?.text).toMatch(/https:\/\/example\.org\/en\/organizacion$/)
  expect(sent[0]?.text).not.toContain('spot')
  expect(JSON.stringify(sent)).not.toContain(ben.email)

  // Applying again reaches the owner: the last they heard is that Ben canceled.
  await apply(ben, session)
  sent.length = 0
  const quietAgain = vi.spyOn(console, 'error').mockReturnValue()
  await notifyApplication(id, ['received'], { deps: failing })
  quietAgain.mockRestore()
  await notifyApplication(id, ['received'], { deps })
  await notifyApplication(id, ['received'], { deps })
  expect(sent.map((m) => m.subject)).toEqual(['New application to Siembra cancelada'])

  // Canceling a pending one again the same day says nothing, nor does what follows.
  await cancel(ben, id)
  await notifyApplication(id, ['volunteer_cancelled'], { deps })
  await apply(ben, session)
  await notifyApplication(id, ['received'], { deps })
  expect(sent).toHaveLength(1)

  // Someone the owner approved always counts, even on the same day.
  const { error } = await owner.client.rpc('decide_application', {
    p_id: id,
    p_decision: 'approved',
  })
  expect(error).toBeNull()
  expect(await cancel(ben, id)).toBe('approved')
  sent.length = 0
  await notifyApplication(id, ['volunteer_cancelled'], { spotOpened: true, deps })
  await notifyApplication(id, ['volunteer_cancelled'], { spotOpened: true, deps })
  expect(sent).toHaveLength(1)
  expect(sent[0]?.text).toContain('a spot opened up')

  // The next day a pending one is told again.
  adminSql(
    `update public.email_log set cycle = cycle - interval '1 day', sent_at = sent_at - interval '1 day'
     where application_id = '${id}'`,
  )
  await apply(ben, session)
  await cancel(ben, id)
  sent.length = 0
  await notifyApplication(id, ['volunteer_cancelled'], { deps })
  expect(sent).toHaveLength(1)

  // The volunteer is not told about their own cancellation.
  const { data } = await deps.db.rpc('change_notices', { p_opportunity_id: opportunityId })
  expect(data).toEqual([])
})

test('applying and canceling in a loop stops writing to the owner, and ends on the truth', async () => {
  const { session } = makeOpportunity('Siembra automática', true)
  const caro = await volunteer('appmail-caro', 'es')
  const perRound: string[][] = []
  for (let round = 0; round < 6; round++) {
    sent.length = 0
    const id = await apply(caro, session)
    await notifyApplication(id, ['received'], { deps })
    expect(await cancel(caro, id)).toBe('approved')
    await notifyApplication(id, ['volunteer_cancelled'], { spotOpened: true, deps })
    perRound.push(sent.map((m) => (m.subject.includes('canceled') ? 'canceled' : 'received')))
  }
  // Whatever the owner heard last, the volunteer is not coming.
  expect(perRound.flat().at(-1)).toBe('canceled')
  const told = ['received', 'canceled']
  expect(perRound).toEqual([told, told, told, ['canceled'], [], []])
})

test('the owner hears every time that someone they approved left, and that they applied again', async () => {
  const { session } = makeOpportunity('Siembra aprobada')
  const dana = await volunteer('appmail-dana', 'es')
  for (let round = 0; round < 5; round++) {
    const id = await apply(dana, session)
    sent.length = 0
    await notifyApplication(id, ['received'], { deps })
    expect(sent).toHaveLength(1)
    const { error } = await owner.client.rpc('decide_application', {
      p_id: id,
      p_decision: 'approved',
    })
    expect(error).toBeNull()
    expect(await cancel(dana, id)).toBe('approved')
    sent.length = 0
    await notifyApplication(id, ['volunteer_cancelled'], { spotOpened: true, deps })
    expect(sent).toHaveLength(1)
  }
})
