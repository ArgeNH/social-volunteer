'use server'

import { revalidatePath } from 'next/cache'
import { hasLocale } from 'next-intl'
import { z } from 'zod'

import { importOpportunity, type ImportResult } from './import-opportunity'
import { parseOpportunity } from './schema'
import { buildSessions, diffSessions, recurrenceText } from './sessions'

import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { redirect } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { adminBackend } from '@/lib/backend/admin'
import { userBackend } from '@/lib/backend/server'

/** `errors` maps a field name (or `form`) to a key under `opportunityForm.errors`. */
export interface FormState {
  ok: boolean
  errors?: Record<string, string>
}

// next-intl's getLocale() is not available inside Server Actions, so the form sends it.
const localeOf = (form: FormData): Locale => {
  const v = form.get('locale')
  return hasLocale(routing.locales, v) ? v : routing.defaultLocale
}

export async function saveOpportunity(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = parseOpportunity(form)
  if (!parsed.success) {
    const errors: Record<string, string> = {}
    for (const { path } of parsed.error.issues) {
      // skills.2 or schedule.weekdays.0 is shown under its list input.
      const name = String(path.findLast((p) => typeof p === 'string'))
      errors[name] = name
    }
    return { ok: false, errors }
  }
  const rawId = form.get('id')
  const id = rawId === null || rawId === '' ? null : z.uuid().safeParse(rawId).data
  if (id === undefined) return { ok: false, errors: { form: 'unknown' } }
  const locale = localeOf(form)
  const client = await userBackend(locale)
  if (!client) return { ok: false, errors: { form: 'session' } }
  // org_id always comes from the caller's own organization, never from the form.
  const org = await getMyOrganization(client)
  if (!org) return { ok: false, errors: { form: 'noOrg' } }

  const { schedule, ...fields } = parsed.data
  const now = new Date()
  const next = buildSessions(schedule, now)
  // A one-off date already past would leave an opportunity without sessions.
  if (next.length === 0) return { ok: false, errors: { date: 'date' } }
  const row = {
    ...fields,
    country: fields.is_remote ? null : 'CO',
    schedule_type: schedule.type,
    recurrence_text: recurrenceText(schedule, locale),
  }
  const failed: FormState = { ok: false, errors: { form: 'unknown' } }

  if (id === null) {
    const { data, error } = await client
      .from('opportunities')
      .insert({ ...row, org_id: org.id, status: 'draft' })
      .select('id')
      .single()
    if (error) return failed
    const { error: e } = await client.from('opportunity_sessions').insert(
      next.map((s) => ({
        opportunity_id: data.id,
        starts_at: s.startsAt,
        ends_at: s.endsAt,
        spots_total: s.spots,
      })),
    )
    if (e) {
      // Undo, so retrying the form does not create a second opportunity.
      await client.from('opportunities').delete().eq('id', data.id)
      return failed
    }
  } else {
    // RLS limits the update to the caller's organizations; no row back means not theirs.
    const { data, error } = await client
      .from('opportunities')
      .update(row)
      .eq('id', id)
      .eq('org_id', org.id)
      .select('id')
    if (error || data.length === 0) return failed
    // Past sessions are never touched. Members can read their sessions' applications (RLS).
    const { data: existing, error: e1 } = await client
      .from('opportunity_sessions')
      .select('id, starts_at, applications(status)')
      .eq('opportunity_id', id)
      .gt('starts_at', now.toISOString())
    if (e1) return failed
    const diff = diffSessions(
      existing.map((s) => ({
        id: s.id,
        starts_at: s.starts_at,
        applied: s.applications.length,
        approved: s.applications.filter((a) => a.status === 'approved').length,
      })),
      next,
    )
    // shortcut: these writes are not one transaction; a failure midway leaves a partial set
    // that the next save repairs. Move into a SQL function if that is ever not enough.
    // Insert and update first, delete last: a failure never leaves fewer sessions than before.
    if (diff.insert.length > 0) {
      const { error: e } = await client.from('opportunity_sessions').insert(
        diff.insert.map((s) => ({
          opportunity_id: id,
          starts_at: s.startsAt,
          ends_at: s.endsAt,
          spots_total: s.spots,
        })),
      )
      if (e) return failed
    }
    for (const u of diff.update) {
      const { error: e } = await client
        .from('opportunity_sessions')
        .update({ spots_total: u.spots, ...(u.endsAt ? { ends_at: u.endsAt } : {}) })
        .eq('id', u.id)
      if (e) return failed
    }
    if (diff.remove.length > 0) {
      const { error: e } = await client.from('opportunity_sessions').delete().in('id', diff.remove)
      if (e) return failed
    }
  }
  redirect({ href: '/organizacion', locale })
  return { ok: true }
}

const statusInput = z.object({ id: z.uuid(), status: z.enum(['draft', 'published', 'closed']) })

export async function setOpportunityStatus(
  id: string,
  status: 'draft' | 'published' | 'closed',
): Promise<FormState> {
  const parsed = statusInput.safeParse({ id, status })
  if (!parsed.success) return { ok: false, errors: { form: 'unknown' } }
  // The locale only picks the language of auth messages.
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false, errors: { form: 'session' } }
  const org = await getMyOrganization(client)
  if (!org) return { ok: false, errors: { form: 'noOrg' } }
  // RLS rejects publishing for an unverified organization; the org status only picks the message.
  const { data, error } = await client
    .from('opportunities')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.id)
    .select('id')
  if (error || data.length === 0) {
    const notVerified = parsed.data.status === 'published' && org.status !== 'verified'
    return { ok: false, errors: { form: notVerified ? 'notVerified' : 'unknown' } }
  }
  revalidatePath('/[locale]/organizacion', 'page')
  return { ok: true }
}

/**
 * "Recibir postulaciones aquí": turns a Public Call into a normal Voluntariado. `missing` holds keys
 * of `opportunityForm.receive.missing`; empty means it is on. The SQL function checks who asks.
 */
export async function receiveApplicationsHere(
  id: string,
): Promise<{ missing: string[] } | { error: 'session' | 'unknown' }> {
  const parsed = z.uuid().safeParse(id)
  if (!parsed.success) return { error: 'unknown' }
  // The locale only picks the language of auth messages.
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { error: 'session' }
  const { data, error } = await client.rpc('receive_applications_here', { p_id: parsed.data })
  if (error) return { error: 'unknown' }
  // It stops being a Public Call everywhere it is listed.
  if (data.length === 0) revalidatePath('/', 'layout')
  return { missing: data }
}

/** "Importar desde texto": prefills the new Voluntariado form; saves nothing. Verified orgs only. */
export async function importOpportunityAction(
  text: unknown,
): Promise<ImportResult | { kind: 'unverified' }> {
  // The length limit is checked on the trimmed text inside, where it answers `tooLong`.
  const parsed = z.string().safeParse(text)
  if (!parsed.success) return { kind: 'failed' }
  // The locale only picks the language of auth messages.
  const client = await userBackend(routing.defaultLocale)
  const org = client && (await getMyOrganization(client))
  if (org?.status !== 'verified') return { kind: 'unverified' }
  return importOpportunity({
    text: parsed.data,
    orgId: org.id,
    now: new Date(),
    admin: adminBackend(),
  })
}
