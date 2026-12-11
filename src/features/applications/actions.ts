'use server'

import { z } from 'zod'

import { applyErrorKey, type ApplyErrorKey } from './errors'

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
  if (status !== 'approved' && status !== 'pending') return { ok: false, error: 'unknown' }
  return { ok: true, status }
}

export async function cancelApplication(id: string): Promise<{ ok: boolean }> {
  if (!z.uuid().safeParse(id).success) return { ok: false }
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false }
  const { error } = await client.rpc('cancel_application', { p_id: id })
  return { ok: !error }
}
