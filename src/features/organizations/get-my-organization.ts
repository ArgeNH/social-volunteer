import type { BackendClient } from '@/lib/backend/browser'
import type { Tables } from '@/lib/backend/types'

/** The organization the signed-in user owns (at most one), or null. */
export async function getMyOrganization(
  client: BackendClient,
): Promise<Tables<'organizations'> | null> {
  // The table hides the NIT from every API user; this function gives it to its administrator.
  const { data, error } = await client.rpc('my_organization').maybeSingle()
  if (error) throw new Error(`my organization failed: ${error.code}`)
  return data
}
