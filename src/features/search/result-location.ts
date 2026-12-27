import type { SearchResult } from './search-opportunities'

import { isSeveralCities } from '@/lib/public-call'

export type ResultLocationInput = Pick<SearchResult, 'is_remote' | 'distance_km' | 'city' | 'lat'>

export interface ResultLocationLabels {
  remote: string
  severalCities: string
  distance: (km: number) => string
}

export function resultLocationLabel(
  result: ResultLocationInput,
  labels: ResultLocationLabels,
): string | null {
  if (result.is_remote) return labels.remote
  if (isSeveralCities(result)) return labels.severalCities
  const parts = [
    result.distance_km !== null ? labels.distance(result.distance_km) : null,
    result.city?.trim(),
  ].filter((part): part is string => Boolean(part))
  return parts.length > 0 ? parts.join(' · ') : null
}
