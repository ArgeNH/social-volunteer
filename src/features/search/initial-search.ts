import { parseSearchParams, searchCenter } from './filters'
import {
  listPlaces,
  searchOpportunities,
  type Place,
  type SearchResult,
} from './search-opportunities'

import type { BackendClient } from '@/lib/backend/browser'
import type { RawSearchParams } from '@/lib/seo'

export interface InitialSearchData {
  query: string
  results: SearchResult[] | null
  places: Place[] | null
}

export function toUrlSearchParams(raw: RawSearchParams | undefined): URLSearchParams {
  const params = new URLSearchParams()
  if (!raw) return params
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined) continue
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item)
    } else {
      params.set(key, value)
    }
  }
  return params
}

export async function loadInitialSearch(
  client: BackendClient,
  rawSearchParams: RawSearchParams | undefined,
): Promise<InitialSearchData> {
  const urlParams = toUrlSearchParams(rawSearchParams)
  const filters = parseSearchParams(urlParams)
  const [resultsOutcome, placesOutcome] = await Promise.allSettled([
    searchOpportunities(client, { ...filters, ...searchCenter(filters) }),
    listPlaces(client),
  ])
  return {
    query: urlParams.toString(),
    results: resultsOutcome.status === 'fulfilled' ? resultsOutcome.value : null,
    places: placesOutcome.status === 'fulfilled' ? placesOutcome.value : null,
  }
}
