import type { BackendClient } from '@/lib/backend/browser'

export async function listFavoriteIds(client: BackendClient): Promise<Set<string>> {
  const { data, error } = await client.from('favorites').select('opportunity_id')
  if (error) throw new Error(`favorites failed: ${error.code}`)
  return new Set(data.map((r) => r.opportunity_id))
}

/** Idempotent: marking twice or unmarking something not saved is not an error. */
export async function setFavorite(
  client: BackendClient,
  opportunityId: string,
  on: boolean,
): Promise<void> {
  const { error } = on
    ? await client
        .from('favorites')
        .upsert(
          { opportunity_id: opportunityId },
          { onConflict: 'user_id,opportunity_id', ignoreDuplicates: true },
        )
    : await client.from('favorites').delete().eq('opportunity_id', opportunityId)
  if (error) throw new Error(`favorite failed: ${error.code}`)
}
