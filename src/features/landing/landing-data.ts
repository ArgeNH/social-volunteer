import { DEFAULT_CENTER, parseSearchParams } from '@/features/search/filters'
import {
  listPlaces,
  searchOpportunities,
  type SearchResult,
} from '@/features/search/search-opportunities'
import type { BackendClient } from '@/lib/backend/browser'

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
