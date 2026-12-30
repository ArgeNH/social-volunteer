import { afterAll, beforeAll, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { adminSql, deleteCreatedUsers, newUser, serviceRole } from './helpers'

import { notifyOpportunityHidden, notifyReviewCreated } from '@/features/organizations/notify'
import type { EmailMessage } from '@/lib/email'

type User = Awaited<ReturnType<typeof newUser>>

let owner: User
let admin: User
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

function one(sql: string): string {
  const row = (JSON.parse(adminSql(sql)) as Record<string, string>[])[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

const setLocale = (user: User, locale: string) =>
  adminSql(`insert into public.profiles (user_id, locale) values ('${user.id}', '${locale}')
    on conflict (user_id) do update set locale = '${locale}'`)

function makeOrg(ownerId: string | null, name: string): string {
  return one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status, verified_at)
     values (${ownerId ? `'${ownerId}'` : 'null'}, '${name}', '900123456-7', 'Prueba', 'Bogotá', 'Bogotá D.C.', 'verified', now())
     returning id`,
  )
}

function makeOpportunity(org: string, title: string): string {
  return one(
    `insert into public.opportunities
       (org_id, title, description, cause, is_remote, schedule_type, duration_hours, status)
     values ('${org}', '${title}', 'Prueba', 'environment', true, 'one_off', 3, 'published')
     returning id`,
  )
}

/** A volunteer whose confirmed hours let them review the organization. */
async function participant(tag: string, org: string): Promise<User> {
  const user = await newUser(tag, `Vera ${tag}`)
  const opportunity = makeOpportunity(org, `Jornada de ${tag}`)
  adminSql(
    `with s as (
       insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
       values ('${opportunity}', now() - interval '1 day', now() - interval '21 hours', 5)
       returning id)
     insert into public.applications (session_id, volunteer_id, status, hours)
     select id, '${user.id}', 'approved', 2 from s`,
  )
  return user
}

async function review(user: User, org: string, comment: string) {
  const { data, error } = await user.client.rpc('save_review', {
    p_org_id: org,
    p_rating: 4,
    p_comment: comment,
  })
  if (error) throw new Error(JSON.stringify(error))
  // The generated type leaves out the null of an edit.
  return data as string | null
}

async function resolve(opportunityId: string, action: 'hide' | 'dismiss') {
  const { error } = await admin.client.rpc('admin_resolve_reports', {
    p_target_type: 'opportunity',
    p_target_id: opportunityId,
    p_action: action,
  })
  if (error) throw new Error(JSON.stringify(error))
}

beforeAll(async () => {
  vi.stubEnv('SITE_URL', 'https://example.org')
  owner = await newUser('ownermail-owner')
  admin = await newUser('ownermail-admin')
  adminSql(`insert into public.profiles (user_id, is_admin) values ('${admin.id}', true)
    on conflict (user_id) do update set is_admin = true`)
  orgId = makeOrg(owner.id, 'Org moderada')
  unclaimedId = makeOrg(null, 'Org sin dueño')
})

afterAll(() => {
  vi.unstubAllEnvs()
  try {
    adminSql(
      `delete from public.reports where reporter_id in (
         select id from auth."user" where email like 'rls-ownermail-%');
       delete from public.applications where session_id in (
         select s.id from public.opportunity_sessions s
         join public.opportunities o on o.id = s.opportunity_id
         where o.org_id in ('${orgId}', '${unclaimedId}'));
       delete from public.organizations where id in ('${orgId}', '${unclaimedId}')`,
    )
  } finally {
    deleteCreatedUsers()
  }
})

test('the owner hears once that moderation hid their opportunity, also after a failure', async () => {
  setLocale(owner, 'en')
  const id = makeOpportunity(orgId, 'Siembra oculta')
  const reporter = await newUser('ownermail-reporter', 'Rita Reportera')
  const { error } = await reporter.client.from('reports').insert({
    target_type: 'opportunity',
    target_id: id,
    reason: 'other',
    details: 'Me pidieron dinero',
  })
  expect(error).toBeNull()

  // Still public: nothing to say.
  sent.length = 0
  await notifyOpportunityHidden(id, deps)
  expect(sent).toEqual([])

  await resolve(id, 'hide')
  const quiet = vi.spyOn(console, 'error').mockReturnValue()
  await notifyOpportunityHidden(id, failing)
  expect(quiet).toHaveBeenCalled()
  quiet.mockRestore()
  // The failure undoes nothing.
  expect(one(`select status from public.opportunities where id = '${id}'`)).toBe('closed')

  await notifyOpportunityHidden(id, deps)
  await notifyOpportunityHidden(id, deps)
  // Another admin can hide it again from a page that was already open.
  await resolve(id, 'hide')
  await notifyOpportunityHidden(id, deps)
  expect(sent.map((m) => [m.to, m.subject])).toEqual([
    [owner.email, 'We hid your opportunity: Siembra oculta'],
  ])
  expect(sent[0]?.text).toContain('Org moderada')
  expect(sent[0]?.text).toMatch(/https:\/\/example\.org\/en\/organizacion$/)
  // Neither who reported it nor what they wrote.
  const whole = JSON.stringify(sent)
  for (const secret of ['Rita', reporter.email, 'dinero']) expect(whole).not.toContain(secret)
})

test('dismissing a report says nothing to the owner', async () => {
  const id = makeOpportunity(orgId, 'Siembra descartada')
  await resolve(id, 'dismiss')
  sent.length = 0
  await notifyOpportunityHidden(id, deps)
  expect(sent).toEqual([])
})

test('an unclaimed organization gets no notice and no error', async () => {
  const id = makeOpportunity(unclaimedId, 'Convocatoria oculta')
  await resolve(id, 'hide')
  sent.length = 0
  const errors = vi.spyOn(console, 'error').mockReturnValue()
  await notifyOpportunityHidden(id, deps)
  expect(errors).not.toHaveBeenCalled()
  errors.mockRestore()
  expect(sent).toEqual([])
})

test('the owner hears once of a new review, also after a failure', async () => {
  setLocale(owner, 'es')
  const vera = await participant('ownermail-vera', orgId)
  const id = await review(vera, orgId, 'Muy bien organizado')
  if (!id) throw new Error('a new review gives its id')

  const quiet = vi.spyOn(console, 'error').mockReturnValue()
  await notifyReviewCreated(id, failing)
  expect(quiet).toHaveBeenCalled()
  quiet.mockRestore()
  // The failure undoes nothing.
  expect(one(`select comment from public.reviews where id = '${id}'`)).toBe('Muy bien organizado')

  sent.length = 0
  await notifyReviewCreated(id, deps)
  await notifyReviewCreated(id, deps)
  expect(sent.map((m) => [m.to, m.subject])).toEqual([
    [owner.email, 'Nueva reseña sobre Org moderada'],
  ])
  expect(sent[0]?.text.endsWith(`https://example.org/es/organizaciones/${orgId}`)).toBe(true)
  // Whoever wrote it is on the page, signed the way it is public.
  expect(JSON.stringify(sent)).not.toContain('Vera')
  expect(JSON.stringify(sent)).not.toContain(vera.email)
})

test('editing a review is not a new one, even if it was written before these notices', async () => {
  const vito = await participant('ownermail-vito', orgId)
  // Without a row in the log, like every review from before.
  expect(await review(vito, orgId, 'Bien')).not.toBeNull()
  expect(await review(vito, orgId, 'Muy bien')).toBeNull()
  expect(one(`select comment from public.reviews where volunteer_id = '${vito.id}'`)).toBe(
    'Muy bien',
  )
})

test('a review of an unclaimed organization gives no notice and no error', async () => {
  const vale = await participant('ownermail-vale', unclaimedId)
  const id = await review(vale, unclaimedId, 'Bien')
  sent.length = 0
  const errors = vi.spyOn(console, 'error').mockReturnValue()
  await notifyReviewCreated(String(id), deps)
  expect(errors).not.toHaveBeenCalled()
  errors.mockRestore()
  expect(id).not.toBeNull()
  expect(sent).toEqual([])
})

test('only the server reads who gets these emails', async () => {
  const id = makeOpportunity(orgId, 'Siembra privada')
  const hidden = await owner.client.rpc('opportunity_hidden_recipient', { p_opportunity_id: id })
  const created = await owner.client.rpc('review_created_recipient', { p_review_id: id })
  expect(hidden.error?.code).toBe('42501')
  expect(created.error?.code).toBe('42501')
})
