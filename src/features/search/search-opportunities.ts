import { toRpcArgs, type SearchFilters } from './filters'

import type { BackendClient } from '@/lib/backend/browser'
import type { Database } from '@/lib/backend/types'

type Generated = Database['public']['Functions']['search_opportunities']['Returns'][number]
type Nullable = 'city' | 'lat' | 'lng' | 'distance_km' | 'source_url'

/** The generated type marks every returned column non-null; these can be null (remote rows, no source). */
export type SearchResult = Omit<Generated, Nullable> & { [K in Nullable]: Generated[K] | null }

export type Place = Database['public']['Functions']['opportunity_places']['Returns'][number]

/** Keywords are matched by the database; only the date sort happens here. */
function sortResults(rows: SearchResult[], filters: SearchFilters): SearchResult[] {
  if (filters.sort !== 'date') return rows
  return [...rows].sort((a, b) => Date.parse(a.next_session_at) - Date.parse(b.next_session_at))
}

export async function searchOpportunities(
  client: BackendClient,
  filters: SearchFilters,
): Promise<SearchResult[]> {
  const { data, error } = await client.rpc('search_opportunities', toRpcArgs(filters))
  if (error) throw new Error(`search failed: ${error.code}`)
  return sortResults(data, filters)
}

export async function listPlaces(client: BackendClient): Promise<Place[]> {
  const { data, error } = await client.rpc('opportunity_places')
  if (error) throw new Error(`places failed: ${error.code}`)
  return data
}
