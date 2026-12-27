'use server'

import { revalidatePath } from 'next/cache'
import { hasLocale } from 'next-intl'
import { z } from 'zod'

import { importOpportunity, type ImportResult } from './import-opportunity'
import { parseOpportunity } from './schema'
import { buildSessions, diffSessions, recurrenceText, type SessionInput } from './sessions'

import { notifyChanges } from '@/features/applications/notify-changes'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { redirect } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { adminBackend } from '@/lib/backend/admin'
import { userBackend } from '@/lib/backend/server'
import type { Enums } from '@/lib/backend/types'

/** `errors` maps a field name (or `form`) to a key under `opportunityForm.errors`. */
export interface FormState {
  ok: boolean
  errors?: Record<string, string>
  /** Not saved yet: people are waiting for these dates, and the organization has to decide. */
  affectedDates?: { startsAt: string; endsAt: string; to: SessionInput; people: number }[]
  /** Not closed yet: how many people have an application to a date still ahead. */
  affectedPeople?: number
}

const ACTIVE: Enums<'application_status'>[] = ['pending', 'approved']
const choiceInput = z.enum(['move', 'cancel'])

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
    // Past sessions are never touched. Members can read their sessions' applications (RLS).
    const { data: existing, error: e1 } = await client
      .from('opportunity_sessions')
      .select('id, starts_at, ends_at, applications(status)')
      .eq('opportunity_id', id)
      .gt('starts_at', now.toISOString())
    if (e1) return failed
    const diff = diffSessions(
      existing.map(({ applications: apps, ...s }) => ({
        ...s,
        applied: apps.length,
        active: apps.filter((a) => ACTIVE.includes(a.status)).length,
        approved: apps.filter((a) => a.status === 'approved').length,
      })),
      next,
    )
    // Anything else counts as not answered.
    const choice = choiceInput.safeParse(form.get('affected')).data
    const affectedDates = diff.replace
      .filter((r) => r.active > 0)
      .map(({ startsAt, endsAt, to, active }) => ({ startsAt, endsAt, to, people: active }))
    // Asked before writing anything.
    if (affectedDates.length > 0 && !choice) return { ok: false, affectedDates }
    // RLS limits the update to the caller's organizations; no row back means not theirs.
    const { data, error } = await client
      .from('opportunities')
      .update(row)
      .eq('id', id)
      .eq('org_id', org.id)
      .select('id')
    if (error || data.length === 0) return failed
    const { error: e2 } = await client.rpc('save_opportunity_sessions', {
      p_opportunity_id: id,
      p_insert: diff.insert.map((s) => ({
        starts_at: s.startsAt,
        ends_at: s.endsAt,
        spots: s.spots,
      })),
      p_update: diff.update.map((u) => ({ id: u.id, spots: u.spots, ends_at: u.endsAt })),
      p_remove: diff.remove,
      p_replace: diff.replace.map((r) => ({ id: r.id, to: r.to.startsAt })),
      ...(choice ? { p_move: choice === 'move' } : {}),
    })
    if (e2) return failed
    if (affectedDates.length > 0) await notifyChanges(id)
  }
  redirect({ href: '/organizacion', locale })
  return { ok: true }
}

const statusInput = z.object({
  id: z.uuid(),
  status: z.enum(['draft', 'published', 'closed']),
  confirmed: z.boolean(),
})

export async function setOpportunityStatus(
  id: string,
  status: 'draft' | 'published' | 'closed',
  confirmed = false,
): Promise<FormState> {
  const parsed = statusInput.safeParse({ id, status, confirmed })
  if (!parsed.success) return { ok: false, errors: { form: 'unknown' } }
  // The locale only picks the language of auth messages.
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false, errors: { form: 'session' } }
  const org = await getMyOrganization(client)
  if (!org) return { ok: false, errors: { form: 'noOrg' } }
  if (parsed.data.status !== 'published' && !parsed.data.confirmed) {
    const { data: apps, error } = await client
      .from('applications')
      .select('volunteer_id, session:opportunity_sessions!inner(opportunity_id)')
      .eq('session.opportunity_id', parsed.data.id)
      .gt('session.starts_at', new Date().toISOString())
      .in('status', ACTIVE)
    if (error) return { ok: false, errors: { form: 'unknown' } }
    // Someone can have applied to several dates.
    const affectedPeople = new Set(apps.map((a) => a.volunteer_id)).size
    if (affectedPeople > 0) return { ok: false, affectedPeople }
  }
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
  // The database cancelled their applications along with the change.
  if (parsed.data.status !== 'published') await notifyChanges(parsed.data.id)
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
