import 'server-only'

import { verifyUnsubscribeToken } from './unsubscribe-token'

import type { BackendClient } from '@/lib/backend/browser'

export type UnsubscribeResult = { ok: true } | { ok: false; reason: 'invalid' | 'error' }

/** Verifies an HMAC unsubscribe token and turns off digest_opt_in without requiring a session. */
export async function unsubscribeFromDigest(
  token: string | undefined,
  deps: { db: BackendClient; secret: string },
): Promise<UnsubscribeResult> {
  const userId = verifyUnsubscribeToken(token ?? '', deps.secret)
  if (!userId) return { ok: false, reason: 'invalid' }

  const { error } = await deps.db
    .from('profiles')
    .update({ digest_opt_in: false })
    .eq('user_id', userId)
  if (error) {
    console.error('[digest] unsubscribe failed', error.message)
    return { ok: false, reason: 'error' }
  }
  return { ok: true }
}
