import { afterAll, beforeAll, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { adminSql, deleteCreatedUsers, newUser, serviceRole } from './helpers'

import { notifyApplication } from '@/features/applications/notify'
import { runHoursReminders } from '@/features/applications/reminders'
import { type EmailMessage, retryFailedEmails } from '@/lib/email'

type User = Awaited<ReturnType<typeof newUser>>

let owner: User
let orgId: string
let unclaimedId: string
const sent: EmailMessage[] = []
const deps = {
  db: serviceRole(),
  send: (m: EmailMessage) => {
    sent.push(m)
    return Promise.resolve()
  },
}
const failing = { ...deps, send: () => Promise.reject(new Error('SES down')) }
// The job covers the whole database: only what is ours counts.
const to = (user: User) => sent.filter((m) => m.to === user.email)

function one(sql: string): string {
  const row = (JSON.parse(adminSql(sql)) as Record<string, string>[])[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

async function quietly(run: () => Promise<unknown>) {
  const quiet = vi.spyOn(console, 'error').mockReturnValue()
  await run()
  quiet.mockRestore()
}

function makeOrg(ownerId: string | null, name: string): string {
  return one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status, verified_at)
     values (${ownerId ? `'${ownerId}'` : 'null'}, '${name}', '900123456-7', 'Prueba', 'Bogotá', 'Bogotá D.C.', 'verified', now())
     returning id`,
  )
}

/** A date of three hours that ended one hour ago, or that starts tomorrow. */
function makeSession(title: string, { ended = true, org = orgId } = {}): string {
  const start = ended ? "now() - interval '4 hours'" : "now() + interval '1 day'"
  return one(
    `with o as (
       insert into public.opportunities
         (org_id, title, description, cause, is_remote, schedule_type, duration_hours, status)
       values ('${org}', '${title}', 'Prueba', 'environment', true, 'one_off', 3, 'published')
       returning id)
     insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
     select id, ${start}, ${start} + interval '3 hours', 5 from o returning id`,
  )
}

async function volunteer(tag: string): Promise<User> {
  const user = await newUser(tag, `Ana ${tag}`)
  adminSql(`insert into public.profiles (user_id, locale, adult_confirmed_at)
    values ('${user.id}', 'es', now())`)
  return user
}

const makeApplication = (session: string, user: User, status = 'approved') =>
  one(
    `insert into public.applications (session_id, volunteer_id, status)
     values ('${session}', '${user.id}', '${status}') returning id`,
  )

async function confirm(id: string, hours: number) {
  const { data, error } = await owner.client.rpc('confirm_hours', { p_id: id, p_hours: hours })
  if (error) throw new Error(JSON.stringify(error))
  return data
}

beforeAll(async () => {
  vi.stubEnv('SITE_URL', 'https://example.org')
  owner = await newUser('hoursmail-owner')
  adminSql(`insert into public.profiles (user_id, locale) values ('${owner.id}', 'en')
    on conflict (user_id) do update set locale = 'en'`)
  orgId = makeOrg(owner.id, 'Org de horas')
  unclaimedId = makeOrg(null, 'Org de horas sin dueño')
})

afterAll(() => {
  vi.unstubAllEnvs()
  try {
    adminSql(
      `delete from public.applications where session_id in (
         select s.id from public.opportunity_sessions s
         join public.opportunities o on o.id = s.opportunity_id
         where o.org_id in ('${orgId}', '${unclaimedId}'));
       delete from public.organizations where id in ('${orgId}', '${unclaimedId}')`,
    )
  } finally {
    deleteCreatedUsers()
  }
})

test('the owner is reminded once of a date that ended without hours, also after a failure', async () => {
  const [ana, ben, caro] = await Promise.all(['hm-ana', 'hm-ben', 'hm-caro'].map(volunteer))
  if (!ana || !ben || !caro) throw new Error('no volunteers')
  const session = makeSession('Siembra terminada')
  const first = makeApplication(session, ana)
  makeApplication(session, ben)
  makeApplication(session, caro)
  await confirm(first, 3)

  await quietly(() => runHoursReminders(failing))
  sent.length = 0
  const result = await runHoursReminders(deps)
  await runHoursReminders(deps)
  expect(result.sent).toBeGreaterThanOrEqual(1)
  expect(to(owner).map((m) => m.subject)).toEqual(['Confirm the hours of Siembra terminada'])
  expect(to(owner)[0]?.text).toContain('2 approved volunteers')
  expect(to(owner)[0]?.text).toMatch(/https:\/\/example\.org\/en\/organizacion\?tab=horas$/)
})

test('nothing to confirm, nothing to remind', async () => {
  const dana = await volunteer('hm-dana')
  // Zero is a confirmation too.
  await confirm(makeApplication(makeSession('Nadie llegó'), dana), 0)
  makeApplication(makeSession('Sin aprobados'), dana, 'pending')
  makeSession('Sin postulaciones')
  makeApplication(makeSession('Todavía no', { ended: false }), dana)
  makeApplication(makeSession('Sin dueño', { org: unclaimedId }), dana)
  // The migration leaves this row for every date that had ended by the launch.
  const before = makeSession('Antes del lanzamiento')
  makeApplication(before, dana)
  adminSql(
    `insert into public.email_log (kind, session_id, cycle, recipient)
     select 'hours_to_confirm', id, ends_at, 'before launch'
     from public.opportunity_sessions where id = '${before}'`,
  )
  sent.length = 0
  await runHoursReminders(deps)
  expect(to(owner)).toEqual([])
})

test('a volunteer hears once, when their hours first go above zero', async () => {
  const eva = await volunteer('hm-eva')
  const id = makeApplication(makeSession('Jornada con certificado'), eva)
  expect(await confirm(id, 0)).toBe(false)
  expect(await confirm(id, 2)).toBe(true)
  expect(await confirm(id, 3)).toBe(false)

  sent.length = 0
  await notifyApplication(id, ['certificate_available'], { deps })
  // Back from zero again: the application already had its email.
  await confirm(id, 0)
  expect(await confirm(id, 1)).toBe(true)
  await notifyApplication(id, ['certificate_available'], { deps })
  expect(sent.map((m) => [m.to, m.subject])).toEqual([
    [eva.email, 'Ya puedes obtener tu certificado de Jornada con certificado'],
  ])
  expect(sent[0]?.text).toMatch(/https:\/\/example\.org\/es\/mis-postulaciones$/)
})

test('correcting hours that were confirmed before these emails is not the first time', async () => {
  const id = makeApplication(makeSession('Horas de antes'), await volunteer('hm-fay'))
  adminSql(`update public.applications set hours = 2 where id = '${id}'`)
  expect(await confirm(id, 4)).toBe(false)
})

test('the job sends again what failed, as it was written, and only once', async () => {
  const gil = await volunteer('hm-gil')
  const id = makeApplication(makeSession('Correo caído'), gil)
  await confirm(id, 2)
  await quietly(() => notifyApplication(id, ['certificate_available'], { deps: failing }))

  await retryFailedEmails(failing)
  sent.length = 0
  await Promise.all([retryFailedEmails(deps), retryFailedEmails(deps)])
  expect(to(gil).map((m) => m.subject)).toEqual([
    'Ya puedes obtener tu certificado de Correo caído',
  ])
  expect(to(gil)[0]?.html).toContain('<!doctype html>')
  // Its text is not kept once it goes out.
  expect(
    one(`select count(*) from public.email_log
         where application_id = '${id}' and message is null and sent_at is not null`),
  ).toBe('1')
})

test('what is no longer true is not sent late', async () => {
  const hal = await volunteer('hm-hal')
  const make = (title: string) => makeApplication(makeSession(title, { ended: false }), hal)
  const set = (id: string, status: string) =>
    adminSql(`update public.applications set status = '${status}' where id = '${id}'`)
  const [gone, back, decided, old] = [make('Se fue'), make('Volvió'), make('Ya'), make('Vieja')]

  await quietly(async () => {
    await notifyApplication(gone, ['approved'], { deps: failing })
    await notifyApplication(back, ['volunteer_cancelled'], { deps: failing })
    await notifyApplication(decided, ['application_pending'], { deps: failing })
    await notifyApplication(old, ['approved'], { deps: failing })
  })
  set(gone, 'cancelled')
  // Newer news about the same application already went out.
  await notifyApplication(decided, ['approved'], { deps })
  adminSql(`update public.email_log set created_at = now() - interval '25 hours'
    where application_id = '${old}'`)

  sent.length = 0
  await retryFailedEmails(deps)
  expect([...to(hal), ...to(owner)]).toEqual([])
  expect(
    one(`select count(*) from public.email_log
         where application_id = '${old}' and message is not null`),
  ).toBe('0')
})

test('a certificate or an approval that was taken back is not announced late', async () => {
  const ivo = await volunteer('hm-ivo')
  const corrected = makeApplication(makeSession('Corregida a cero'), ivo)
  const again = makeApplication(makeSession('Otra vez pendiente', { ended: false }), ivo)
  await confirm(corrected, 2)
  await quietly(async () => {
    await notifyApplication(corrected, ['certificate_available'], { deps: failing })
    await notifyApplication(again, ['approved'], { deps: failing })
  })
  await confirm(corrected, 0)
  adminSql(`update public.applications set status = 'pending' where id = '${again}'`)
  sent.length = 0
  await retryFailedEmails(deps)
  expect(to(ivo)).toEqual([])
})

test('after an outage the owner still hears of the application that waits for them', async () => {
  const jan = await volunteer('hm-jan')
  const id = makeApplication(makeSession('Caída larga', { ended: false }), jan, 'pending')
  // Applied, canceled and applied again: none of the emails went out.
  await quietly(async () => {
    await notifyApplication(id, ['received'], { deps: failing })
    await notifyApplication(id, ['volunteer_cancelled'], { deps: failing })
    await notifyApplication(id, ['received'], { deps: failing })
  })
  sent.length = 0
  await retryFailedEmails(deps)
  expect(to(owner).map((m) => m.subject)).toEqual(['New application to Caída larga'])
})

test('an email that fails again later is still sent by the job', async () => {
  const kim = await volunteer('hm-kim')
  const id = makeApplication(makeSession('Falla otra vez'), kim)
  await quietly(() => notifyApplication(id, ['certificate_available'], { deps: failing }))
  await confirm(id, 2)
  // Like a row from before the retries, which has no date.
  adminSql(`update public.email_log set created_at = null where application_id = '${id}'`)
  await quietly(() => notifyApplication(id, ['certificate_available'], { deps: failing }))
  sent.length = 0
  await retryFailedEmails(deps)
  expect(to(kim)).toHaveLength(1)
})

test('only the server reads the job lists', async () => {
  const due = await owner.client.rpc('due_hours_reminders')
  const failed = await owner.client.rpc('take_failed_emails')
  expect(due.error?.code).toBe('42501')
  expect(failed.error?.code).toBe('42501')
})
