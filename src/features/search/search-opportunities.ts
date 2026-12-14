import { toRpcArgs, type SearchFilters } from './filters'

import type { BackendClient } from '@/lib/backend/browser'
import type { Database } from '@/lib/backend/types'

type Generated = Database['public']['Functions']['search_opportunities']['Returns'][number]
type Nullable = 'city' | 'lat' | 'lng' | 'distance_km' | 'source_url'

/** The generated type marks every returned column non-null; these can be null (remote rows, no source). */
export type SearchResult = Omit<Generated, Nullable> & { [K in Nullable]: Generated[K] | null }

export type Place = Database['public']['Functions']['opportunity_places']['Returns'][number]

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function filterAndSortResults(rows: SearchResult[], filters: SearchFilters): SearchResult[] {
  let out = rows
  if (filters.q) {
    const tokens = normalizeText(filters.q).split(/\s+/).filter(Boolean)
    if (tokens.length > 0) {
      out = out.filter((r) => {
        const haystack = normalizeText([r.title, r.org_name, r.city ?? '', r.cause].join(' '))
        return tokens.every((tok) => haystack.includes(tok))
      })
    }
  }
  if (filters.sort === 'date') {
    out = [...out].sort((a, b) => Date.parse(a.next_session_at) - Date.parse(b.next_session_at))
  }
  return out
}

export async function searchOpportunities(
  client: BackendClient,
  filters: SearchFilters,
): Promise<SearchResult[]> {
  const { data, error } = await client.rpc('search_opportunities', toRpcArgs(filters))
  if (error) throw new Error(`search failed: ${error.code}`)
  return filterAndSortResults(data, filters)
}

export async function listPlaces(client: BackendClient): Promise<Place[]> {
  const { data, error } = await client.rpc('opportunity_places')
  if (error) throw new Error(`places failed: ${error.code}`)
  return data
}
