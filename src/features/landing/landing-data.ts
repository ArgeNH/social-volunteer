import { DEFAULT_CENTER, parseSearchParams } from '@/features/search/filters'
import {
  listPlaces,
  searchOpportunities,
  type SearchResult,
} from '@/features/search/search-opportunities'
import type { BackendClient } from '@/lib/backend/browser'
import type { Cause } from '@/lib/causes'

export interface LandingData {
  total: number
  places: number
  preview: SearchResult[]
  /** Every onsite result near central Bogotá, for the pins on the hero's map. */
  pins: SearchResult[]
  /** The first public calls, as many as the section shows. */
  publicCalls: SearchResult[]
  /** How many public calls there are (within the search's own row limit). */
  callCount: number
  /** A sample row for the "Sample" legend: never a real call. */
  sample: SearchResult | null
}

const EMPTY: LandingData = {
  total: 0,
  places: 0,
  preview: [],
  pins: [],
  publicCalls: [],
  callCount: 0,
  sample: null,
}

const CALLS_SHOWN = 3

/** Real figures for the landing page; a backend failure gives zeros, never an error page. */
export async function getLandingData(client: BackendClient): Promise<LandingData> {
  try {
    const [places, near, wide] = await Promise.all([
      listPlaces(client),
      searchOpportunities(
        client,
        parseSearchParams(
          new URLSearchParams({
            mode: 'onsite',
            lat: String(DEFAULT_CENTER.lat),
            lng: String(DEFAULT_CENTER.lng),
          }),
        ),
      ),
      searchOpportunities(client, parseSearchParams(new URLSearchParams('radius=100'))),
    ])
    const calls = wide.filter((r) => r.source_url)
    return {
      total: places.reduce((n, p) => n + p.total, 0),
      places: places.filter((p) => p.city).length,
      preview: near.slice(0, 4),
      pins: near,
      publicCalls: calls.slice(0, CALLS_SHOWN),
      callCount: calls.length,
      sample: near.find((r) => r.is_sample) ?? null,
    }
  } catch {
    return EMPTY
  }
}

const TILE = 512 // Amazon Location static maps use 512px Web Mercator tiles.

function world(p: { lat: number; lng: number }, zoom: number) {
  const scale = TILE * 2 ** zoom
  const sin = Math.sin((p.lat * Math.PI) / 180)
  return {
    x: ((p.lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  }
}

/** Pixel position of `point` on a static map of `size` centred on `center` at `zoom`. */
export function projectPin(
  center: { lat: number; lng: number },
  zoom: number,
  size: { width: number; height: number },
  point: { lat: number; lng: number },
): { x: number; y: number } {
  const c = world(center, zoom)
  const p = world(point, zoom)
  return { x: size.width / 2 + (p.x - c.x), y: size.height / 2 + (p.y - c.y) }
}

const CARDS_SHOWN = 6

/** The sticker row: public calls first, then the nearest rows, each once. */
export function stickerCards(d: Pick<LandingData, 'publicCalls' | 'preview'>): SearchResult[] {
  const seen = new Set<string>()
  return [...d.publicCalls, ...d.preview]
    .filter((r) => !seen.has(r.id) && seen.add(r.id))
    .slice(0, CARDS_SHOWN)
}

// The static map image's own size: the panel keeps this ratio so projected pins stay on their streets.
export const MAP = { width: 880, height: 540 }
export const MAP_ZOOM = 12

export interface MapPin {
  id: string
  cause: Cause
  /** Percent of the image width. */
  x: number
  /** Percent of the image height. */
  y: number
}

/** Real, placed rows as pins on the static map; samples stay off it so the map shows only real things. */
export function mapPins(rows: SearchResult[]): MapPin[] {
  return rows.flatMap((r) => {
    if (r.is_sample || r.lat === null || r.lng === null) return []
    const p = projectPin(DEFAULT_CENTER, MAP_ZOOM, MAP, { lat: r.lat, lng: r.lng })
    if (p.x <= 8 || p.x >= MAP.width - 8 || p.y <= 8 || p.y >= MAP.height - 8) return []
    return [{ id: r.id, cause: r.cause, x: (p.x / MAP.width) * 100, y: (p.y / MAP.height) * 100 }]
  })
}

/** The Amazon Location static map around central Bogotá, or null without an API key. */
export function mapUrl(key: string | undefined): string | null {
  if (!key) return null
  return `https://maps.geo.us-east-2.amazonaws.com/v2/static/map?style=Standard&width=${String(MAP.width)}&height=${String(MAP.height)}&zoom=${String(MAP_ZOOM)}&center=${String(DEFAULT_CENTER.lng)},${String(DEFAULT_CENTER.lat)}&key=${encodeURIComponent(key)}`
}
