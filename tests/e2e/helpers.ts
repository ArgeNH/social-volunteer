import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'

import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { Page } from '@playwright/test'

import { getImpactSummary, type ImpactSummary } from '@/features/impact/get-impact-summary'
import type { Database } from '@/lib/backend/types'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

export interface E2EUser {
  id: string
  email: string
  password: string
  name: string
}

export interface E2EFixture {
  orgUser: E2EUser
  volunteerUser: E2EUser
  orgId: string
  orgName: string
  opportunityId: string
  opportunityTitle: string
  sessionId: string
  city: string
  cause: 'environment'
  baseline: ImpactSummary
}

export function canRunLocalE2E(baseURL: string | undefined): boolean {
  if (!existsSync('amplify.local.json')) return false
  try {
    const parsed = new URL(baseURL ?? 'http://localhost:3000')
    return LOCAL_HOSTS.has(parsed.hostname)
  } catch {
    return false
  }
}

function localBackendClient() {
  const local = JSON.parse(readFileSync('amplify.local.json', 'utf8')) as {
    local?: { endpoint?: string }
  }
  const url = process.env.AMPLIFY_BACKEND_URL ?? local.local?.endpoint ?? 'http://localhost:3001'
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? 'hpk_v1.local'
  return createClient<Database>(url, key)
}

function adminSql(sql: string): string {
  return execFileSync('aws', ['amplifygen3', 'local', 'db', 'query', sql], { encoding: 'utf8' })
}

function sqlOne(sql: string): string {
  const rows = JSON.parse(adminSql(sql)) as Record<string, string>[]
  const first = rows[0]
  const value = first ? Object.values(first)[0] : undefined
  if (value === undefined) throw new Error(`Expected row from SQL: ${sql}`)
  return value
}

function escapeSql(value: string): string {
  return value.replaceAll("'", "''")
}

export async function createLocalUser(tag: string, name: string): Promise<E2EUser> {
  const client = localBackendClient()
  const email = `e2e-${tag}-${randomUUID().slice(0, 8)}@cerca.test`
  const password = `E2ePass-${randomUUID()}`
  const { data, error } = await client.auth.signUp.email({ email, password, name })
  if (error) throw new Error(`E2E sign-up failed: ${JSON.stringify(error)}`)
  const id = data.user?.id
  if (!id) throw new Error('E2E sign-up returned no user id')
  return { id, email, password, name }
}

export function deleteLocalUser(email: string): void {
  execFileSync(
    'aws',
    ['amplifygen3', 'local', 'backend', 'user', 'delete', '--email', email, '--yes'],
    { stdio: 'ignore' },
  )
}

interface MailpitMessage {
  Subject: string
  HTML: string
}

/** The emails the local mail catcher holds for one address. */
export async function localEmailsTo(email: string): Promise<MailpitMessage[]> {
  const status = JSON.parse(
    execFileSync('aws', ['amplifygen3', 'local', 'status'], { encoding: 'utf8' }),
  ) as { data: { mail: { ui?: string } } }
  const url = status.data.mail.ui
  if (!url) throw new Error('The local mail catcher is not running: aws amplifygen3 local run')
  const query = encodeURIComponent(`to:"${email}"`)
  const list = (await (await fetch(`${url}/api/v1/search?query=${query}`)).json()) as {
    messages: { ID: string }[]
  }
  return Promise.all(
    list.messages.map(
      async (m) => (await (await fetch(`${url}/api/v1/message/${m.ID}`)).json()) as MailpitMessage,
    ),
  )
}

export async function createE2EFixture(): Promise<E2EFixture> {
  const client = localBackendClient()
  const baseline = await getImpactSummary(client)
  const suffix = randomUUID().slice(0, 8)
  const orgUser = await createLocalUser('org', `Org E2E ${suffix}`)
  let volunteerUser: E2EUser | undefined
  let orgId: string | undefined

  try {
    volunteerUser = await createLocalUser('vol', `Voluntario E2E ${suffix}`)

    const orgName = `Fundación E2E ${suffix}`
    const opportunityTitle = `Jornada ambiental E2E ${suffix}`
    const city = 'Bogotá'

    orgId = sqlOne(
      `insert into public.organizations
         (owner_user_id, name, legal_id, description, city, region, status, verified_at, is_sample)
       values (
         '${escapeSql(orgUser.id)}',
         '${escapeSql(orgName)}',
         '900${suffix.slice(0, 6)}-1',
         'Organización verificada creada para la prueba E2E de extremo a extremo.',
         '${escapeSql(city)}',
         'Bogotá D.C.',
         'verified',
         now(),
         false
       )
       returning id`,
    )

    const opportunityId = sqlOne(
      `insert into public.opportunities
         (org_id, title, description, cause, is_remote, address, city, region, country,
          lat, lng, schedule_type, duration_hours, auto_approve, status, is_sample)
       values (
         '${escapeSql(orgId)}',
         '${escapeSql(opportunityTitle)}',
         'Jornada de siembra y limpieza comunitaria para validar el ciclo completo de voluntariado.',
         'environment',
         false,
         'Parque Simón Bolívar',
         '${escapeSql(city)}',
         'Bogotá D.C.',
         'CO',
         4.6097,
         -74.0817,
         'one_off',
         3,
         false,
         'published',
         false
       )
       returning id`,
    )

    const sessionId = sqlOne(
      `insert into public.opportunity_sessions
         (opportunity_id, starts_at, ends_at, spots_total)
       values (
         '${escapeSql(opportunityId)}',
         now() + interval '1 day',
         now() + interval '1 day 3 hours',
         5
       )
       returning id`,
    )

    return {
      orgUser,
      volunteerUser,
      orgId,
      orgName,
      opportunityId,
      opportunityTitle,
      sessionId,
      city,
      cause: 'environment',
      baseline,
    }
  } catch (err) {
    cleanupFixture({
      orgUser,
      ...(volunteerUser ? { volunteerUser } : {}),
      ...(orgId ? { orgId } : {}),
    })
    throw err
  }
}

/** An Unclaimed Organization with one transcribed Public Call, and the three people of the claim. */
export async function createClaimFixture() {
  const suffix = randomUUID().slice(0, 8)
  const orgName = `Fundación por administrar ${suffix}`
  const opportunityTitle = `Convocatoria transcrita ${suffix}`
  const users: E2EUser[] = []
  let orgId: string | undefined
  const cleanup = () => {
    try {
      cleanupFixture(orgId ? { orgId } : {})
    } finally {
      for (const u of users) deleteLocalUser(u.email)
    }
  }
  const user = async (tag: string, name: string) => {
    const u = await createLocalUser(tag, name)
    users.push(u)
    return u
  }
  try {
    const representative = await user('rep', `Representante E2E ${suffix}`)
    const adminUser = await user('admin', `Admin E2E ${suffix}`)
    const volunteerUser = await user('vol', `Voluntario E2E ${suffix}`)
    makeAdmin(adminUser)
    orgId = sqlOne(
      `insert into public.organizations (name, legal_id, description, website, city, region, status)
       values ('${orgName}', 'fuente: example.org', 'Organización transcrita para la prueba E2E.',
         'https://example.org', 'Cali', 'Valle del Cauca', 'verified')
       returning id`,
    )
    const opportunityId = sqlOne(
      `insert into public.opportunities
         (org_id, title, description, cause, city, region, country, lat, lng, schedule_type,
          status, source_url, reviewed_on)
       values ('${orgId}', '${opportunityTitle}',
         'Convocatoria transcrita del sitio oficial para probar la activación.', 'health',
         'Cali', 'Valle del Cauca', 'CO', 3.4516, -76.532, 'one_off', 'published',
         'https://example.org/voluntariado', now()::date)
       returning id`,
    )
    adminSql(
      `insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
       values ('${opportunityId}', now() + interval '5 days', now() + interval '5 days 3 hours', 30)`,
    )
    return {
      representative,
      adminUser,
      volunteerUser,
      orgId,
      orgName,
      opportunityId,
      opportunityTitle,
      cleanup,
    }
  } catch (err) {
    cleanup()
    throw err
  }
}

/** Who got each email of the app about a subject, from its log: the catcher only holds auth mail. */
export function loggedEmails(
  column:
    'application_id' | 'organization_id' | 'report_target_id' | 'opportunity_id' | 'review_id',
  id: string,
) {
  return JSON.parse(
    adminSql(
      `select kind, recipient from public.email_log
       where ${column} = '${escapeSql(id)}' and sent_at is not null order by id`,
    ),
  ) as { kind: string; recipient: string }[]
}

/** The only application of this person. */
export function applicationIdOf(user: E2EUser): string {
  return sqlOne(`select id from public.applications where volunteer_id = '${escapeSql(user.id)}'`)
}

export function approveAutomatically(opportunityId: string): void {
  adminSql(
    `update public.opportunities set auto_approve = true where id = '${escapeSql(opportunityId)}'`,
  )
}

export function organizationIdByName(name: string): string {
  return sqlOne(`select id from public.organizations where name = '${escapeSql(name)}'`)
}

/** What an admin verified: its owner can edit the rest, never this. */
export function organizationIdentity(orgId: string) {
  const [row] = JSON.parse(
    adminSql(
      `select name, legal_id, status, verified_at from public.organizations where id = '${escapeSql(orgId)}'`,
    ),
  ) as { name: string; legal_id: string; status: string; verified_at: string }[]
  if (!row) throw new Error('no organization')
  return row
}

/** Gives an organization the NIT and website another one is going to repeat. */
export function setOrganizationIdentity(orgId: string, nit: string, website: string): void {
  adminSql(
    `update public.organizations set legal_id = '${escapeSql(nit)}', website = '${escapeSql(website)}'
     where id = '${escapeSql(orgId)}'`,
  )
}

export function makeAdmin(user: E2EUser): void {
  adminSql(
    `insert into public.profiles (user_id, is_admin) values ('${escapeSql(user.id)}', true)
     on conflict (user_id) do update set is_admin = true`,
  )
}

/** The only review of this person. */
export function reviewIdOf(user: E2EUser): string {
  return sqlOne(`select id from public.reviews where volunteer_id = '${escapeSql(user.id)}'`)
}

/** An approved application with its hours: the date has to be over. */
export function confirmHours(sessionId: string, user: E2EUser, hours: number): void {
  adminSql(
    `insert into public.applications (session_id, volunteer_id, status, hours)
     values ('${escapeSql(sessionId)}', '${escapeSql(user.id)}', 'approved', ${String(hours)})`,
  )
}

/** Leaves the date with one spot, taken by `approved`, and `waiting` still pending. */
export function fillSession(sessionId: string, approved: E2EUser, waiting: E2EUser): void {
  adminSql(
    `update public.opportunity_sessions set spots_total = 1 where id = '${escapeSql(sessionId)}';
     insert into public.applications (session_id, volunteer_id, status) values
       ('${escapeSql(sessionId)}', '${escapeSql(approved.id)}', 'approved'),
       ('${escapeSql(sessionId)}', '${escapeSql(waiting.id)}', 'pending')`,
  )
}

export function moveSessionToPast(sessionId: string, durationHours: number): void {
  const startHoursAgo = durationHours + 2
  // Disable user triggers inside a single transaction solely to fast-forward
  // this test session past its end time so the organization can confirm hours.
  adminSql(
    `begin;
     alter table public.opportunity_sessions disable trigger user;
     update public.opportunity_sessions
     set starts_at = now() - interval '${String(startHoursAgo)} hours',
         ends_at = now() - interval '2 hours'
     where id = '${escapeSql(sessionId)}';
     alter table public.opportunity_sessions enable trigger user;
     commit;`,
  )
}

export function cleanupFixture(fixture: Partial<E2EFixture>): void {
  try {
    if (fixture.orgId) {
      const id = escapeSql(fixture.orgId)
      adminSql(
        `delete from public.certificates where opportunity_id in (
           select id from public.opportunities where org_id = '${id}'
         );
         delete from public.email_log where application_id in (
           select a.id from public.applications a
           join public.opportunity_sessions s on s.id = a.session_id
           join public.opportunities o on o.id = s.opportunity_id
           where o.org_id = '${id}'
         );
         delete from public.applications where session_id in (
           select s.id from public.opportunity_sessions s
           join public.opportunities o on o.id = s.opportunity_id
           where o.org_id = '${id}'
         );
         delete from public.organizations where id = '${id}';`,
      )
    }
  } finally {
    if (fixture.volunteerUser) deleteLocalUser(fixture.volunteerUser.email)
    if (fixture.orgUser) deleteLocalUser(fixture.orgUser.email)
  }
}

export async function signInInBrowser(
  page: Page,
  credentials: Pick<E2EUser, 'email' | 'password'>,
): Promise<void> {
  await page.goto('/es/ingresar')
  await page.getByLabel('Correo').fill(credentials.email)
  await page.getByLabel('Contraseña').fill(credentials.password)
  await Promise.all([
    page.waitForURL((url) => !url.pathname.endsWith('/ingresar')),
    page.getByRole('button', { name: 'Ingresar' }).click(),
  ])
}

export function subscribeToDigest(user: E2EUser): void {
  adminSql(
    `insert into public.profiles (user_id, display_name, digest_opt_in)
     values ('${escapeSql(user.id)}', '${escapeSql(user.name)}', true)
     on conflict (user_id) do update set digest_opt_in = true`,
  )
}

export function isSubscribedToDigest(user: E2EUser): boolean {
  return (
    sqlOne(
      `select digest_opt_in::text from public.profiles where user_id = '${escapeSql(user.id)}'`,
    ) === 'true'
  )
}
