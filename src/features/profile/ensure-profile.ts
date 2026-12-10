import type { BackendClient } from '@/lib/backend/browser'

/** Creates the user's profile once; an existing profile is left untouched. */
export async function ensureProfile(
  client: BackendClient,
  user: { id: string; name?: string },
  locale: 'es' | 'en',
): Promise<void> {
  // ON CONFLICT DO NOTHING: a non-admin duplicate insert would otherwise come back as an opaque 409.
  const { error } = await client.from('profiles').upsert(
    {
      user_id: user.id,
      display_name: user.name ?? null,
      locale,
      // Every path that creates an account shows the privacy notice first (sign-up box, Google note).
      privacy_accepted_at: new Date().toISOString(),
    },
    { onConflict: 'user_id', ignoreDuplicates: true },
  )
  if (error) throw new Error(`ensureProfile failed: ${error.code}`)
}
