import { afterAll, beforeAll, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { adminSql, deleteCreatedUsers, newUser, serviceRole } from './helpers'

import { notifyAdmins } from '@/features/admin/notify'
import { notifyClaimDecision } from '@/features/claims/notify'
import {
  notifyOrganizationDecision,
  notifyOrganizationReceived,
} from '@/features/organizations/notify'
import type { EmailMessage } from '@/lib/email'

type User = Awaited<ReturnType<typeof newUser>>

let owner: User
let ana: User
let ben: User
let orgId: string
let listedId: string
const sent: EmailMessage[] = []
const deps = {
  db: serviceRole(),
  send: (m: EmailMessage) => {
    sent.push(m)
    return Promise.resolve()
  },
}
// Any other admin of the local database also gets the notices.
const toOurAdmins = () => sent.filter((m) => m.to === ana.email || m.to === ben.email)

function one(sql: string): string {
  const row = (JSON.parse(adminSql(sql)) as Record<string, string>[])[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

const makeAdmin = (user: User, locale: string) =>
  adminSql(
    `insert into public.profiles (user_id, is_admin, locale) values ('${user.id}', true, '${locale}')
     on conflict (user_id) do update set is_admin = true, locale = '${locale}'`,
  )

const decide = (decision: 'verified' | 'rejected', reason?: string) =>
  ana.client.rpc('admin_decide_organization', {
    p_org_id: orgId,
    p_decision: decision,
    ...(reason ? { p_reason: reason } : {}),
  })

const resubmit = () =>
  owner.client.rpc('resubmit_organization', {
    p_org_id: orgId,
    p_name: 'Org avisada',
    p_legal_id: '900123456-7',
    p_website: '',
    p_socials: {},
    p_description: 'Organización de prueba para los avisos',
    p_city: 'Bogotá',
    p_region: 'Bogotá D.C.',
  })

beforeAll(async () => {
  owner = await newUser('notice-owner')
  ana = await newUser('notice-ana')
  ben = await newUser('notice-ben')
  makeAdmin(ana, 'es')
  makeAdmin(ben, 'en')
  adminSql(`insert into public.profiles (user_id, locale) values ('${owner.id}', 'en')
    on conflict (user_id) do update set locale = 'en'`)
  const { data, error } = await owner.client
    .from('organizations')
    .insert({
      name: 'Org avisada',
      legal_id: '900123456-7',
      description: 'Organización de prueba para los avisos',
      city: 'Bogotá',
      region: 'Bogotá D.C.',
    })
    .select('id')
    .single()
  if (error) throw new Error(JSON.stringify(error))
  orgId = data.id
  listedId = one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status)
     values (null, 'Org sin dueño', 'fuente: example.org', 'Transcrita', 'Cali', 'Valle', 'verified')
     returning id`,
  )
})

afterAll(() => {
  try {
    adminSql(`delete from public.organizations where id in ('${orgId}', '${listedId}')`)
  } finally {
    deleteCreatedUsers()
  }
})

test('every admin hears once, in their language, that an organization arrived', async () => {
  sent.length = 0
  await notifyAdmins('organization', orgId, deps)
  await notifyAdmins('organization', orgId, deps)
  expect(
    toOurAdmins()
      .map((m) => m.to)
      .sort(),
  ).toEqual([ana.email, ben.email].sort())
  const es = sent.find((m) => m.to === ana.email)
  expect(es?.subject).toBe('Organización por revisar: Org avisada')
  expect(es?.text).toMatch(/\/es\/admin$/)
  expect(sent.find((m) => m.to === ben.email)?.text).toMatch(/\/en\/admin$/)
  // The NIT stays in the admin page.
  expect(es?.html).not.toContain('900123456-7')
})

test('whoever registers hears once, in their language, that it is under review', async () => {
  const quiet = vi.spyOn(console, 'error').mockReturnValue()
  await notifyOrganizationReceived(orgId, {
    ...deps,
    send: () => Promise.reject(new Error('SES down')),
  })
  expect(quiet).toHaveBeenCalled()
  quiet.mockRestore()

  // The one that failed goes out now, and only once.
  sent.length = 0
  await notifyOrganizationReceived(orgId, deps)
  await notifyOrganizationReceived(orgId, deps)
  expect(sent.map((m) => [m.to, m.subject])).toEqual([[owner.email, 'We received Org avisada']])
  expect(sent[0]?.text).toMatch(/\/en\/organizacion$/)
  // The NIT stays in the panel.
  expect(sent[0]?.html).not.toContain('900123456-7')
})

test('an organization nobody manages gets no confirmation', async () => {
  sent.length = 0
  const unclaimed = one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status)
     values (null, 'Org pendiente sin dueño', 'fuente: example.org', 'Transcrita', 'Cali', 'Valle', 'pending')
     returning id`,
  )
  try {
    await notifyOrganizationReceived(unclaimed, deps)
    expect(sent).toEqual([])
  } finally {
    adminSql(`delete from public.organizations where id = '${unclaimed}'`)
  }
})

test('each decision reaches the administrator in their language, a second rejection too', async () => {
  sent.length = 0
  // Still pending: nothing to say.
  await notifyOrganizationDecision(orgId, deps)
  expect(sent).toEqual([])

  expect((await decide('rejected', 'Falta el NIT')).error).toBeNull()
  await notifyOrganizationDecision(orgId, deps)
  await notifyOrganizationDecision(orgId, deps)
  expect(sent.map((m) => [m.to, m.subject])).toEqual([
    [owner.email, "We couldn't verify Org avisada"],
  ])
  expect(sent[0]?.text).toContain('Reason: Falta el NIT')
  expect(sent[0]?.text).toMatch(/\/en\/organizacion$/)

  sent.length = 0
  expect((await resubmit()).error).toBeNull()
  await notifyAdmins('organization', orgId, deps)
  expect(toOurAdmins()).toHaveLength(2)

  sent.length = 0
  await notifyOrganizationReceived(orgId, deps)
  await notifyOrganizationReceived(orgId, deps)
  expect(sent.map((m) => [m.to, m.subject])).toEqual([[owner.email, 'We received Org avisada']])

  sent.length = 0
  expect((await decide('rejected', 'Falta el sitio')).error).toBeNull()
  await notifyOrganizationDecision(orgId, deps)
  expect(sent[0]?.text).toContain('Reason: Falta el sitio')

  sent.length = 0
  expect((await resubmit()).error).toBeNull()
  expect((await decide('verified')).error).toBeNull()
  await notifyOrganizationDecision(orgId, deps)
  expect(sent.map((m) => m.subject)).toEqual(['Org avisada is now verified on Una Mano'])
  expect(sent[0]?.text).not.toContain('Reason')

  // Already decided: nothing is under review.
  sent.length = 0
  await notifyOrganizationReceived(orgId, deps)
  expect(sent).toEqual([])
})

test('the notice of a claim does not stop the email with its decision', async () => {
  sent.length = 0
  const asker = await newUser('notice-asker')
  const { data: claimId, error } = await asker.client.rpc('request_organization_claim', {
    p_org_id: listedId,
    p_kind: 'remove',
    p_role_title: 'Dirección',
    p_email: 'contacto@example.org',
  })
  if (error) throw new Error(JSON.stringify(error))
  await notifyAdmins('claim', claimId, deps)
  const notice = sent.find((m) => m.to === ana.email)
  expect(notice?.subject).toBe('Solicitud para quitar Org sin dueño')
  expect(notice?.text).toContain('/es/admin?tab=solicitudes')

  sent.length = 0
  await ana.client.rpc('admin_decide_claim', {
    p_id: claimId,
    p_decision: 'rejected',
    p_reason: 'No contestan',
  })
  await notifyClaimDecision(claimId, deps)
  await notifyClaimDecision(claimId, deps)
  expect(sent.map((m) => m.to)).toEqual([asker.email])
})

test('one email per reported target until it is resolved', async () => {
  const opportunityId = one(
    `insert into public.opportunities
       (org_id, title, description, cause, is_remote, schedule_type, duration_hours, status)
     values ('${orgId}', 'Jornada reportada', 'Prueba', 'environment', true, 'one_off', 2, 'published')
     returning id`,
  )
  const report = async (tag: string) => {
    const user = await newUser(tag)
    const { error } = await user.client
      .from('reports')
      .insert({ target_type: 'opportunity', target_id: opportunityId, reason: 'scam' })
    if (error) throw new Error(JSON.stringify(error))
    await notifyAdmins('opportunity', opportunityId, deps)
  }
  sent.length = 0
  await report('notice-r1')
  await report('notice-r2')
  expect(toOurAdmins()).toHaveLength(2)
  const es = sent.find((m) => m.to === ana.email)
  expect(es?.subject).toBe('Voluntariado reportado: Jornada reportada')
  expect(es?.text).toContain('/es/admin?tab=reportes')

  sent.length = 0
  await ana.client.rpc('admin_resolve_reports', {
    p_target_type: 'opportunity',
    p_target_id: opportunityId,
    p_action: 'dismiss',
  })
  await notifyAdmins('opportunity', opportunityId, deps)
  expect(sent).toEqual([])
  await report('notice-r3')
  expect(toOurAdmins()).toHaveLength(2)
})

test('an email that failed goes out with the next report', async () => {
  const quiet = vi.spyOn(console, 'error').mockReturnValue()
  const target = one(
    `insert into public.opportunities
       (org_id, title, description, cause, is_remote, schedule_type, duration_hours, status)
     values ('${orgId}', 'Aviso fallido', 'Prueba', 'environment', true, 'one_off', 2, 'published')
     returning id`,
  )
  const reporter = await newUser('notice-r4')
  await reporter.client
    .from('reports')
    .insert({ target_type: 'opportunity', target_id: target, reason: 'scam' })
  await notifyAdmins('opportunity', target, {
    ...deps,
    send: () => Promise.reject(new Error('SES down')),
  })
  expect(quiet).toHaveBeenCalled()
  quiet.mockRestore()
  sent.length = 0
  await notifyAdmins('opportunity', target, deps)
  await notifyAdmins('opportunity', target, deps)
  expect(toOurAdmins()).toHaveLength(2)
})

test('a reported review names its organization, not its text', async () => {
  const author = await newUser('notice-author')
  const reviewId = one(
    `begin;
     alter table public.reviews disable trigger user;
     insert into public.reviews (organization_id, volunteer_id, rating, comment)
     values ('${orgId}', '${author.id}', 1, 'Texto ofensivo');
     alter table public.reviews enable trigger user;
     commit;
     select id from public.reviews where volunteer_id = '${author.id}'`,
  )
  const { error } = await owner.client
    .from('reports')
    .insert({ target_type: 'review', target_id: reviewId, reason: 'inappropriate' })
  expect(error).toBeNull()
  sent.length = 0
  await notifyAdmins('review', reviewId, deps)
  const es = sent.find((m) => m.to === ana.email)
  expect(es?.subject).toBe('Reseña reportada: Org avisada')
  expect(es?.html).not.toContain('Texto ofensivo')
})

test('only the server reads who gets the emails', async () => {
  const decision = await ana.client.rpc('organization_decision_recipient', { p_org_id: orgId })
  const request = await ana.client.rpc('review_request_recipients', {
    p_subject: 'organization',
    p_id: orgId,
  })
  const received = await ana.client.rpc('organization_received_recipient', { p_org_id: orgId })
  expect(received.error?.code).toBe('42501')
  expect(decision.error?.code).toBe('42501')
  expect(request.error?.code).toBe('42501')
})

test('the log takes every kind of notice, once per subject', () => {
  const opportunity = one(
    `insert into public.opportunities
       (org_id, title, description, cause, is_remote, schedule_type, duration_hours, status)
     values ('${orgId}', 'Jornada registrada', 'Prueba', 'environment', true, 'one_off', 2, 'published')
     returning id`,
  )
  const session = () =>
    one(
      `insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
       values ('${opportunity}', now() + interval '1 day', now() + interval '26 hours', 5)
       returning id`,
    )
  const [first, second] = [session(), session()]
  const application = one(
    `insert into public.applications (session_id, volunteer_id, status)
     values ('${first}', '${ben.id}', 'pending')
     returning id`,
  )
  const review = one(
    `begin;
     alter table public.reviews disable trigger user;
     insert into public.reviews (organization_id, volunteer_id, rating)
     values ('${orgId}', '${ben.id}', 5);
     alter table public.reviews enable trigger user;
     commit;
     select id from public.reviews where volunteer_id = '${ben.id}'`,
  )
  const log = (kind: string, subjects: Record<string, string>) =>
    adminSql(
      `insert into public.email_log (kind, cycle, recipient, ${Object.keys(subjects).join(', ')})
       values ('${kind}', '2027-01-01', 'a@cerca.test',
         ${Object.values(subjects)
           .map((id) => `'${id}'`)
           .join(', ')})`,
    )
  log('organization_received', { organization_id: orgId })
  log('volunteer_cancelled', { application_id: application })
  log('application_pending', { application_id: application })
  log('certificate_available', { application_id: application })
  log('opportunity_hidden', { opportunity_id: opportunity })
  log('review_created', { review_id: review })
  log('hours_to_confirm', { session_id: first })
  // Two dates can end at the same time: each one has its own reminder.
  log('hours_to_confirm', { session_id: second })

  expect(() => log('hours_to_confirm', { session_id: first })).toThrow(/email_log_once/)
  expect(() =>
    log('opportunity_hidden', { opportunity_id: opportunity, session_id: first }),
  ).toThrow(/email_log_one_subject/)
  expect(() => log('unknown', { organization_id: orgId })).toThrow(/email_log_kind_check/)

  // Its organization cannot be deleted while the application exists.
  adminSql(`delete from public.applications where id = '${application}'`)
})
