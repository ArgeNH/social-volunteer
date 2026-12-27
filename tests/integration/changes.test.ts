import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser, serviceRole } from './helpers'

import type { EmailMessage } from '@/lib/email'

vi.mock('server-only', () => ({}))

type User = Awaited<ReturnType<typeof newUser>>

const DAY = 86_400_000
const HOUR = 3_600_000

let owner: User
let admin: User
let orgId: string

function rows(sql: string): Record<string, string>[] {
  return JSON.parse(adminSql(sql)) as Record<string, string>[]
}

function one(sql: string): string {
  const row = rows(sql)[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

async function volunteer(tag: string, locale = 'es'): Promise<User> {
  const u = await newUser(tag, `Ana ${tag}`)
  adminSql(
    `insert into public.profiles (user_id, locale, adult_confirmed_at) values ('${u.id}', '${locale}', now())`,
  )
  return u
}

function makeOpportunity(title: string, auto = true): string {
  return one(
    `insert into public.opportunities
       (org_id, title, description, cause, is_remote, schedule_type, duration_hours, auto_approve, status)
     values ('${orgId}', '${title}', 'Prueba', 'environment', true, 'one_off', 3, ${String(auto)}, 'published')
     returning id`,
  )
}

const inDays = (days: number) =>
  new Date(Math.floor(Date.now() / 1000) * 1000 + days * DAY).toISOString()
const plus = (iso: string, ms: number) => new Date(Date.parse(iso) + ms).toISOString()

function makeSession(opportunityId: string, startsAt: string, spots = 5): string {
  return one(
    `insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
     values ('${opportunityId}', '${startsAt}', '${plus(startsAt, 3 * HOUR)}', ${String(spots)}) returning id`,
  )
}

async function apply(u: User, session: string): Promise<string> {
  const { data, error } = await u.client.rpc('apply_to_session', { p_session_id: session })
  const id = data?.[0]?.application_id
  if (error || !id) throw new Error(JSON.stringify(error))
  return id
}

async function mine(u: User) {
  const { data, error } = await u.client.rpc('my_applications')
  if (error) throw new Error(JSON.stringify(error))
  return data
}

const close = (id: string) =>
  owner.client.from('opportunities').update({ status: 'closed' }).eq('id', id)

/** Replaces one date with another, the way the edit form saves it. */
const replace = (opportunityId: string, session: string, to: string, move?: boolean) =>
  owner.client.rpc('save_opportunity_sessions', {
    p_opportunity_id: opportunityId,
    p_insert: [{ starts_at: to, ends_at: plus(to, 3 * HOUR), spots: 1 }],
    p_update: [],
    p_remove: [],
    p_replace: [{ id: session, to }],
    ...(move === undefined ? {} : { p_move: move }),
  })

async function notify(opportunityId: string, fail = false): Promise<EmailMessage[]> {
  const { notifyChanges } = await import('@/features/applications/notify-changes')
  const sent: EmailMessage[] = []
  await notifyChanges(opportunityId, {
    db: serviceRole(),
    send: (m) => {
      sent.push(m)
      return fail ? Promise.reject(new Error('smtp down')) : Promise.resolve()
    },
  })
  return sent
}

const publicDates = async (opportunityId: string) => {
  const { data, error } = await anon()
    .from('opportunity_sessions')
    .select('id, starts_at, spots_total')
    .eq('opportunity_id', opportunityId)
    .order('starts_at')
  if (error) throw new Error(error.message)
  return data
}

beforeAll(async () => {
  vi.stubEnv('SITE_URL', 'https://example.org')
  owner = await newUser('chgowner')
  admin = await newUser('chgadmin')
  adminSql(
    `insert into public.profiles (user_id, is_admin) values ('${admin.id}', true)
     on conflict (user_id) do update set is_admin = true`,
  )
  orgId = one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status, verified_at)
     values ('${owner.id}', 'Org cambios', '900123456-7', 'Prueba', 'Bogotá', 'Bogotá D.C.', 'verified', now())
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

describe('closing an opportunity', () => {
  test('cancels pending and approved applications to future dates and keeps past ones', async () => {
    const opp = makeOpportunity('Cierre')
    const v = await volunteer('close')
    const waiting = await volunteer('closewait')
    const full = makeSession(opp, inDays(7), 1)
    await apply(v, full)
    // It was already waiting when the date filled up.
    adminSql(`insert into public.applications (session_id, volunteer_id, status)
      values ('${full}', '${waiting.id}', 'pending')`)
    const past = makeSession(opp, inDays(-3))
    adminSql(
      `insert into public.applications (session_id, volunteer_id, status, hours, hours_confirmed_at)
       values ('${past}', '${v.id}', 'approved', 3, now())`,
    )

    expect((await close(opp)).error).toBeNull()

    expect(await mine(v)).toEqual([
      expect.objectContaining({ status: 'approved', hours: 3, cancelled_by: null }),
      expect.objectContaining({
        status: 'cancelled',
        cancelled_by: 'organization',
        is_public: false,
      }),
    ])
    expect(await mine(waiting)).toEqual([
      expect.objectContaining({ status: 'cancelled', cancelled_by: 'organization' }),
    ])
  })

  test('each person gets one email in their language with all their dates, once', async () => {
    const opp = makeOpportunity('Cierre con correo')
    const es = await volunteer('mailes')
    const en = await volunteer('mailen', 'en')
    const [a, b] = [makeSession(opp, inDays(7)), makeSession(opp, inDays(14))]
    await apply(es, a)
    await apply(es, b)
    await apply(en, a)
    await close(opp)

    const sent = await notify(opp)
    expect(sent.map((m) => m.to).sort()).toEqual([en.email, es.email].sort())
    const toEs = sent.find((m) => m.to === es.email)
    expect(toEs?.subject).toBe('Se canceló: Cierre con correo')
    expect(toEs?.text).toContain('Hola Ana mailes, Org cambios canceló estas fechas')
    expect(toEs?.text.match(/^- /gm)).toHaveLength(2)
    expect(toEs?.text).toContain('https://example.org/es/mis-postulaciones')
    expect(sent.find((m) => m.to === en.email)?.subject).toBe('Canceled: Cierre con correo')
    expect(await notify(opp)).toEqual([])
  })

  test('someone who applied while it was closing is told too', async () => {
    const opp = makeOpportunity('Justo al cerrar')
    const v = await volunteer('justthen')
    const id = await apply(v, makeSession(opp, inDays(7)))
    // The closing started before this application, and waited for it.
    adminSql(
      `update public.applications set applied_at = now() + interval '1 minute' where id = '${id}'`,
    )
    await close(opp)
    expect((await mine(v))[0]?.cancelled_by).toBe('organization')
    expect(await notify(opp)).toHaveLength(1)
  })

  test('a failed email does not undo the change', async () => {
    const opp = makeOpportunity('Correo caído')
    const v = await volunteer('smtp')
    await apply(v, makeSession(opp, inDays(7)))
    await close(opp)
    expect(await notify(opp, true)).toHaveLength(1)
    expect((await mine(v))[0]?.status).toBe('cancelled')
  })

  test('after publishing again the person can apply, and cancelling is then their own', async () => {
    const opp = makeOpportunity('Reabierto')
    const v = await volunteer('reopen')
    const s = makeSession(opp, inDays(7))
    const id = await apply(v, s)
    await close(opp)
    await owner.client.from('opportunities').update({ status: 'published' }).eq('id', opp)
    await apply(v, s)
    expect(await mine(v)).toEqual([
      expect.objectContaining({ status: 'approved', cancelled_by: null, is_public: true }),
    ])
    await v.client.rpc('cancel_application', { p_id: id })
    expect((await mine(v))[0]).toMatchObject({ status: 'cancelled', cancelled_by: null })
    expect(await notify(opp)).toEqual([])
  })

  test('hiding it by moderation cancels too and does not blame the organization', async () => {
    const opp = makeOpportunity('Moderado')
    const v = await volunteer('hide')
    await apply(v, makeSession(opp, inDays(7)))
    const { error } = await admin.client.rpc('admin_resolve_reports', {
      p_target_type: 'opportunity',
      p_target_id: opp,
      p_action: 'hide',
    })
    expect(error).toBeNull()
    expect((await mine(v))[0]).toMatchObject({ status: 'cancelled', cancelled_by: 'moderation' })
    const [mail] = await notify(opp)
    expect(mail?.text).toContain('ya no está disponible en Una Mano')
    expect(mail?.text).not.toContain('Org cambios canceló')
  })

  test('only the server reads who to notify', async () => {
    const { error } = await owner.client.rpc('change_notices', {
      p_opportunity_id: makeOpportunity('Privado'),
    })
    expect(error).not.toBeNull()
  })
})

describe('changing a date with applications', () => {
  test('is refused until the organization decides, and leaves one active date', async () => {
    const opp = makeOpportunity('Sin decidir')
    const s = makeSession(opp, inDays(7))
    await apply(await volunteer('undecided'), s)
    const { error } = await replace(opp, s, inDays(9))
    expect(error?.message).toContain('choice_needed')
    expect((await publicDates(opp)).map((d) => d.id)).toEqual([s])
  })

  test('moving takes people to the new date, makes room and tells them both dates', async () => {
    const opp = makeOpportunity('Mover')
    const [a, b] = [await volunteer('movea'), await volunteer('moveb')]
    const s = makeSession(opp, inDays(7))
    await apply(a, s)
    await apply(b, s)
    const to = inDays(9)
    expect((await replace(opp, s, to, true)).error).toBeNull()

    const dates = await publicDates(opp)
    expect(dates).toHaveLength(1)
    expect(Date.parse(dates[0]?.starts_at ?? '')).toBe(Date.parse(to))
    expect(dates[0]?.spots_total).toBe(2)
    const [moved] = await mine(a)
    expect(moved).toMatchObject({ status: 'approved', cancelled_by: null })
    expect(Date.parse(moved?.starts_at ?? '')).toBe(Date.parse(to))

    const sent = await notify(opp)
    expect(sent).toHaveLength(2)
    expect(sent[0]?.subject).toBe('Cambió la fecha de Mover')
    expect(sent[0]?.text).toMatch(/Antes: .+\n {2}Ahora: /)

    // A second change is another email.
    const again = await replace(opp, dates[0]?.id ?? '', inDays(11), true)
    expect(again.error).toBeNull()
    expect(await notify(opp)).toHaveLength(2)
  })

  test('someone who already has the new date is not moved onto it twice', async () => {
    const opp = makeOpportunity('Ya inscrita')
    const v = await volunteer('both')
    const s = makeSession(opp, inDays(7))
    const to = inDays(9)
    const other = makeSession(opp, to)
    await apply(v, s)
    await apply(v, other)
    const { error } = await owner.client.rpc('save_opportunity_sessions', {
      p_opportunity_id: opp,
      p_insert: [],
      p_update: [],
      p_remove: [],
      p_replace: [{ id: s, to }],
      p_move: true,
    })
    expect(error).toBeNull()
    expect((await mine(v)).map((m) => [m.status, m.cancelled_by])).toEqual([
      ['cancelled', 'organization'],
      ['approved', null],
    ])
  })

  test('an approval is never lost to a pending or cancelled application on the new date', async () => {
    const opp = makeOpportunity('Conserva la aprobación')
    const [pending, cancelled] = [await volunteer('keepp'), await volunteer('keepc')]
    const s = makeSession(opp, inDays(7))
    const to = inDays(9)
    const target = makeSession(opp, to)
    await apply(pending, s)
    await apply(cancelled, s)
    await apply(pending, target)
    adminSql(`update public.applications set status = 'pending' where session_id = '${target}'`)
    await cancelled.client.rpc('cancel_application', { p_id: await apply(cancelled, target) })
    const { error } = await owner.client.rpc('save_opportunity_sessions', {
      p_opportunity_id: opp,
      p_insert: [],
      p_update: [],
      p_remove: [],
      p_replace: [{ id: s, to }],
      p_move: true,
    })
    expect(error).toBeNull()
    for (const v of [pending, cancelled])
      expect((await mine(v)).map((m) => [m.status, Date.parse(m.starts_at)])).toEqual([
        ['approved', Date.parse(to)],
      ])
    expect((await notify(opp)).map((m) => m.subject)).toEqual(
      Array(2).fill('Cambió la fecha de Conserva la aprobación'),
    )
  })

  test('an approval that waited for a move does not skip the spots of the new date', async () => {
    const opp = makeOpportunity('Aprobar a la vez', false)
    const v = await volunteer('race')
    const s = makeSession(opp, inDays(7))
    const other = makeSession(opp, inDays(9))
    const id = await apply(v, s)
    const move = promisify(execFile)('aws', [
      'amplifygen3',
      'local',
      'db',
      'query',
      `do $$ begin
         perform 1 from public.opportunity_sessions where id = '${s}' for update;
         perform pg_sleep(4);
         update public.applications set session_id = '${other}' where id = '${id}';
       end $$`,
    ])
    await vi.waitUntil(
      () =>
        one(`select count(*)::text from pg_stat_activity where state = 'active'
                 and query like '%pg_sleep%' and pid <> pg_backend_pid()`) !== '0',
      { timeout: 4000, interval: 100 },
    )
    const { error } = await owner.client.rpc('decide_application', {
      p_id: id,
      p_decision: 'approved',
    })
    await move
    expect(error?.message).toContain('not_pending')
    expect((await mine(v))[0]?.status).toBe('pending')
  })

  test('cancelling closes the old date everywhere and tells people', async () => {
    const opp = makeOpportunity('Cancelar fecha')
    const v = await volunteer('dropdate')
    const s = makeSession(opp, inDays(3))
    await apply(v, s)
    expect((await replace(opp, s, inDays(30), false)).error).toBeNull()

    expect((await publicDates(opp)).map((d) => d.id)).not.toContain(s)
    expect((await mine(v))[0]).toMatchObject({ status: 'cancelled', cancelled_by: 'organization' })
    const late = await (await volunteer('late')).client.rpc('apply_to_session', { p_session_id: s })
    expect(late.error?.message).toContain('session_not_open')
    const digest = await serviceRole().rpc('digest_opportunities_for_user', { p_limit: 20 })
    expect(digest.data?.map((d) => d.id)).not.toContain(opp)
    expect((await notify(opp))[0]?.text).toContain('canceló esta fecha')
  })

  test('a date left with only cancelled applications goes without asking', async () => {
    const opp = makeOpportunity('Solo canceladas')
    const v = await volunteer('gone')
    const s = makeSession(opp, inDays(7))
    await v.client.rpc('cancel_application', { p_id: await apply(v, s) })
    expect((await replace(opp, s, inDays(9))).error).toBeNull()
    expect(await publicDates(opp)).toHaveLength(1)
    expect((await mine(v))[0]?.cancelled_by).toBeNull()
    expect(await notify(opp)).toEqual([])
  })

  test('another organization cannot change it', async () => {
    const opp = makeOpportunity('Ajeno')
    const s = makeSession(opp, inDays(7))
    const stranger = await newUser('chgstranger')
    const { error } = await stranger.client.rpc('replace_session', {
      p_id: s,
      p_to: inDays(9),
      p_move: false,
    })
    expect(error?.message).toContain('not_allowed')
    expect(await publicDates(opp)).toHaveLength(1)
  })
})

describe('reminders', () => {
  const due = async () => (await serviceRole().rpc('due_reminders')).data ?? []

  test('greet by name, skip closed opportunities and cover the new date after a move', async () => {
    const opp = makeOpportunity('Recordar')
    const v = await volunteer('remindname')
    const s = makeSession(opp, inDays(0.2))
    const id = await apply(v, s)
    const first = (await due()).find((r) => r.application_id === id)
    expect(first?.volunteer_name).toBe('Ana remindname')
    adminSql(
      `insert into public.email_log (kind, application_id, cycle, recipient)
       values ('reminder', '${id}', '${first?.cycle ?? ''}', 'x@cerca.test')`,
    )
    expect((await due()).map((r) => r.application_id)).not.toContain(id)

    await replace(opp, s, inDays(0.5), true)
    expect((await due()).map((r) => r.application_id)).toContain(id)

    // Even if an application were left active, a closed opportunity sends nothing.
    await close(opp)
    adminSql(`update public.applications set status = 'approved' where id = '${id}'`)
    expect((await due()).map((r) => r.application_id)).not.toContain(id)
  })
})
