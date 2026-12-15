import type { SearchResult } from './search-opportunities'

export type ResultLocationInput = Pick<SearchResult, 'is_remote' | 'distance_km' | 'city'>

export interface ResultLocationLabels {
  remote: string
  distance: (km: number) => string
}

export function resultLocationLabel(
  result: ResultLocationInput,
  labels: ResultLocationLabels,
): string | null {
  if (result.is_remote) return labels.remote
  const parts = [
    result.distance_km !== null ? labels.distance(result.distance_km) : null,
    result.city?.trim(),
  ].filter((part): part is string => Boolean(part))
  return parts.length > 0 ? parts.join(' · ') : null
}
