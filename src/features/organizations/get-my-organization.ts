import type { BackendClient } from '@/lib/backend/browser'
import type { Tables } from '@/lib/backend/types'

/** The organization the signed-in user owns (at most one), or null. */
export async function getMyOrganization(
  client: BackendClient,
): Promise<Tables<'organizations'> | null> {
  // org_members only shows the caller's own rows, so no user id is needed.
  const { data, error } = await client
    .from('org_members')
    .select('organizations(*)')
    .eq('role', 'owner')
    .maybeSingle()
  if (error) throw new Error(`my organization failed: ${error.code}`)
  return data?.organizations ?? null
}
