'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { applyErrorKey, cancelErrorKey, type ApplyErrorKey, type CancelErrorKey } from './errors'
import { notifyApplication } from './notify'

import { routing } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'

export type ApplyResult =
  { ok: true; status: 'approved' | 'pending' } | { ok: false; error: ApplyErrorKey }

const applyInput = z.object({
  sessionId: z.uuid(),
  message: z.string().trim().max(1000),
  confirmAdult: z.boolean(),
})

export async function applyToSession(
  sessionId: string,
  message: string,
  confirmAdult: boolean,
): Promise<ApplyResult> {
  const parsed = applyInput.safeParse({ sessionId, message, confirmAdult })
  if (!parsed.success) return { ok: false, error: 'unknown' }
  // The locale only picks the language of auth messages.
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false, error: 'login' }
  if (parsed.data.confirmAdult) {
    // RLS limits the update to the caller's own profile row.
    const { error } = await client
      .from('profiles')
      .update({ adult_confirmed_at: new Date().toISOString() })
      .is('adult_confirmed_at', null)
    if (error) return { ok: false, error: 'unknown' }
  }
  const { data, error } = await client.rpc('apply_to_session', {
    p_session_id: parsed.data.sessionId,
    ...(parsed.data.message ? { p_message: parsed.data.message } : {}),
  })
  if (error) return { ok: false, error: applyErrorKey(error) }
  const status = data[0]?.status
  const applicationId = data[0]?.application_id
  if (!applicationId || (status !== 'approved' && status !== 'pending'))
    return { ok: false, error: 'unknown' }
  await notifyApplication(
    applicationId,
    status === 'approved' ? ['received', 'approved'] : ['received', 'application_pending'],
  )
  return { ok: true, status }
}

export type CancelResult = { ok: true } | { ok: false; error: CancelErrorKey }

export async function cancelApplication(id: string): Promise<CancelResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: 'cancel' }
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false, error: 'cancel' }
  const { data, error } = await client.rpc('cancel_application', { p_id: id })
  if (error) return { ok: false, error: cancelErrorKey(error) }
  await notifyApplication(id, ['volunteer_cancelled'], { spotOpened: data === 'approved' })
  return { ok: true }
}

const decideInput = z.object({ id: z.uuid(), decision: z.enum(['approved', 'rejected']) })

export async function decideApplication(
  id: string,
  decision: 'approved' | 'rejected',
): Promise<{ ok: boolean; error?: 'no_spots' | 'unknown' }> {
  const parsed = decideInput.safeParse({ id, decision })
  if (!parsed.success) return { ok: false, error: 'unknown' }
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false, error: 'unknown' }
  const { error } = await client.rpc('decide_application', {
    p_id: parsed.data.id,
    p_decision: parsed.data.decision,
  })
  // Also on failure: a row the volunteer cancelled meanwhile must leave the pending list.
  revalidatePath('/[locale]/organizacion', 'page')
  if (error)
    return { ok: false, error: applyErrorKey(error) === 'no_spots' ? 'no_spots' : 'unknown' }
  await notifyApplication(parsed.data.id, [parsed.data.decision])
  return { ok: true }
}

const hoursInput = z.object({ id: z.uuid(), hours: z.number().min(0).max(999) })

/** The database refuses sessions not yet ended, non-approved applications and other organizations. */
export async function confirmHours(id: string, hours: number): Promise<{ ok: boolean }> {
  const parsed = hoursInput.safeParse({ id, hours })
  if (!parsed.success) return { ok: false }
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false }
  const { data, error } = await client.rpc('confirm_hours', {
    p_id: parsed.data.id,
    p_hours: parsed.data.hours,
  })
  revalidatePath('/[locale]/organizacion', 'page')
  if (data) await notifyApplication(parsed.data.id, ['certificate_available'])
  return { ok: !error }
}

/** Same code while the confirmed total is unchanged; the database refuses zero hours. */
export async function getCertificate(
  opportunityId: string,
): Promise<{ ok: true; code: string } | { ok: false }> {
  if (!z.uuid().safeParse(opportunityId).success) return { ok: false }
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false }
  const { data, error } = await client.rpc('issue_certificate', { p_opportunity_id: opportunityId })
  return error ? { ok: false } : { ok: true, code: data }
}
