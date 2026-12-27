import type { Locale } from '@/i18n/routing'

export const LOCATION_REGION = 'us-east-2'

export type GeocodeResult =
  | {
      ok: true
      city: string
      lat: number
      lng: number
      source: 'location' | 'fallback'
    }
  | {
      ok: false
      reason: 'not_found' | 'unavailable'
    }

export interface GeocodeOptions {
  apiKey: string
  locale: Locale
  region?: string
  /** The app's origin; the key only accepts it with the final slash a browser sends. */
  referer?: string
  fetchImpl?: typeof fetch
}

interface LocationGeocodeResponse {
  ResultItems?: {
    Title?: string
    Address?: {
      Label?: string
      Locality?: string
    }
    Position?: unknown
  }[]
}

const COLOMBIA_CITIES: readonly { name: string; lat: number; lng: number }[] = [
  { name: 'Bogotá', lat: 4.6097, lng: -74.0817 },
  { name: 'Medellín', lat: 6.2442, lng: -75.5812 },
  { name: 'Cali', lat: 3.4516, lng: -76.532 },
  { name: 'Barranquilla', lat: 10.9685, lng: -74.7813 },
  { name: 'Cartagena', lat: 10.391, lng: -75.4794 },
  { name: 'Bucaramanga', lat: 7.1193, lng: -73.1227 },
  { name: 'Pereira', lat: 4.8133, lng: -75.6961 },
  { name: 'Santa Marta', lat: 11.2408, lng: -74.199 },
  { name: 'Manizales', lat: 5.0703, lng: -75.5138 },
  { name: 'Cúcuta', lat: 7.8939, lng: -72.5078 },
  { name: 'Ibagué', lat: 4.4389, lng: -75.2322 },
  { name: 'Pasto', lat: 1.2136, lng: -77.2811 },
  { name: 'Villavicencio', lat: 4.142, lng: -73.6266 },
  { name: 'Neiva', lat: 2.9273, lng: -75.2819 },
  { name: 'Armenia', lat: 4.5339, lng: -75.6811 },
  { name: 'Montería', lat: 8.7479, lng: -75.8814 },
  { name: 'Popayán', lat: 2.4448, lng: -76.6147 },
  { name: 'Sincelejo', lat: 9.3047, lng: -75.3978 },
  { name: 'Tunja', lat: 5.5353, lng: -73.3678 },
  { name: 'Valledupar', lat: 10.4631, lng: -73.2532 },
  { name: 'Soacha', lat: 4.5794, lng: -74.2168 },
  { name: 'Envigado', lat: 6.1699, lng: -75.5878 },
  { name: 'Chía', lat: 4.8616, lng: -74.0587 },
]

function normalizeCity(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

function lookupFallbackCity(query: string): GeocodeResult | null {
  const firstPart = query.split(',')[0] ?? query
  const normalized = normalizeCity(firstPart)
  if (!normalized) return null
  const match = COLOMBIA_CITIES.find((c) => normalizeCity(c.name) === normalized)
  if (!match) return null
  return { ok: true, city: match.name, lat: match.lat, lng: match.lng, source: 'fallback' }
}

function parsePosition(pos: unknown): { lat: number; lng: number } | null {
  if (!Array.isArray(pos) || pos.length < 2) return null
  const [lng, lat] = pos as [unknown, unknown]
  if (typeof lat !== 'number' || typeof lng !== 'number') return null
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  return { lat, lng }
}

/**
 * Resolves a Colombian city name into coordinates via Amazon Location Places v2 Geocode.
 * Falls back to a built-in Colombian city list only when Location is unconfigured or unavailable.
 */
export async function geocodeCity(query: string, opts: GeocodeOptions): Promise<GeocodeResult> {
  const trimmed = query.trim()
  if (!trimmed) return { ok: false, reason: 'not_found' }

  const key = opts.apiKey.trim()
  if (!key) {
    return lookupFallbackCity(trimmed) ?? { ok: false, reason: 'unavailable' }
  }

  const region = opts.region ?? LOCATION_REGION
  const fetchImpl = opts.fetchImpl ?? fetch
  const url = `https://places.geo.${region}.amazonaws.com/v2/geocode?key=${encodeURIComponent(key)}`
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (opts.referer) headers.referer = new URL(opts.referer).href

  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        QueryText: trimmed,
        // Only municipalities: an invented name otherwise matches a neighborhood of another city.
        Filter: { IncludeCountries: ['COL'], IncludePlaceTypes: ['Locality'] },
        Language: opts.locale,
        MaxResults: 1,
        // The profile keeps the coordinates.
        IntendedUse: 'Storage',
      }),
    })
    if (!res.ok) {
      return lookupFallbackCity(trimmed) ?? { ok: false, reason: 'unavailable' }
    }
    const payload = (await res.json()) as LocationGeocodeResponse
    const first = payload.ResultItems?.[0]
    const position = parsePosition(first?.Position)
    if (!first || !position) return { ok: false, reason: 'not_found' }
    const nonEmpty = (v: string | undefined): string | undefined => {
      const t = v?.trim()
      return t && t.length > 0 ? t : undefined
    }
    const city = nonEmpty(first.Address?.Locality) ?? nonEmpty(first.Title) ?? trimmed
    return { ok: true, city, lat: position.lat, lng: position.lng, source: 'location' }
  } catch {
    return lookupFallbackCity(trimmed) ?? { ok: false, reason: 'unavailable' }
  }
}
