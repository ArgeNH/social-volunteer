import { toRpcArgs, type SearchFilters } from './filters'

import type { BackendClient } from '@/lib/backend/browser'
import type { Database } from '@/lib/backend/types'

type Generated = Database['public']['Functions']['search_opportunities']['Returns'][number]
type Nullable = 'city' | 'lat' | 'lng' | 'distance_km' | 'next_session_at' | 'source_url'

/** The generated type marks every returned column non-null; these can be null (remote rows, no source, no published date). */
export type SearchResult = Omit<Generated, Nullable> & { [K in Nullable]: Generated[K] | null }

export type Place = Database['public']['Functions']['opportunity_places']['Returns'][number]

export async function searchOpportunities(
  client: BackendClient,
  filters: SearchFilters,
): Promise<SearchResult[]> {
  const { data, error } = await client.rpc('search_opportunities', toRpcArgs(filters))
  if (error) throw new Error(`search failed: ${error.code}`)
  return data
}

export async function listPlaces(client: BackendClient): Promise<Place[]> {
  const { data, error } = await client.rpc('opportunity_places')
  if (error) throw new Error(`places failed: ${error.code}`)
  return data
}
