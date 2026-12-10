import type { SessionState } from './use-session'

import { ensureProfile } from '@/features/profile/ensure-profile'
import type { BackendClient } from '@/lib/backend/browser'

/** Reads the session and makes sure a signed-in user has a profile (covers Google sign-in). */
export async function syncSession(
  client: BackendClient,
  locale: 'es' | 'en',
): Promise<SessionState> {
  const { data } = await client.auth.getSession()
  const u = data.session?.user
  if (!u) return { status: 'signedOut', user: null }
  await ensureProfile(client, { id: u.id, ...(u.name ? { name: u.name } : {}) }, locale)
  return {
    status: 'signedIn',
    user: { id: u.id, ...(u.email ? { email: u.email } : {}), ...(u.name ? { name: u.name } : {}) },
  }
}
