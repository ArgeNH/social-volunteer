import { z } from 'zod'

import { CAUSES, type Cause } from '@/lib/causes'
import type { Database } from '@/lib/backend/types'

export type SearchMode = 'any' | 'onsite' | 'remote'
export type SearchSort = 'distance' | 'date'

export interface SearchFilters {
  q?: string
  sort?: SearchSort
  lat?: number
  lng?: number
  radiusKm: number
  cause?: Cause
  country?: string
  region?: string
  city?: string
  mode: SearchMode
  /** YYYY-MM-DD, a day in Bogotá */
  from?: string
  /** YYYY-MM-DD, a day in Bogotá */
  to?: string
  /** Days of the week in Bogotá, 0 = Sunday. */
  weekdays?: number[]
}

export type SearchArgs = Database['public']['Functions']['search_opportunities']['Args']

export const DEFAULT_CENTER = { lat: 4.6097, lng: -74.0817 } as const
export const DEFAULT_RADIUS_KM = 10

const lat = z.coerce.number().min(-90).max(90)
const lng = z.coerce.number().min(-180).max(180)
const radius = z.coerce
  .number()
  .refine((n) => Number.isFinite(n))
  .transform((n) => Math.min(100, Math.max(1, n)))
const cause = z.enum(CAUSES)
const mode = z.enum(['any', 'onsite', 'remote'])
const sort = z.enum(['distance', 'date'])
const day = z.iso.date()
const weekdays = z
  .string()
  .regex(/^[0-6](,[0-6])*$/)
  .transform((s) => [...new Set(s.split(',').map(Number))].sort())
const place = z.string().trim().min(1).max(80)
/** Longer keywords are rejected in the form and ignored in the URL. */
export const QUERY_MAX_LENGTH = 300
const queryText = z.string().trim().min(1).max(QUERY_MAX_LENGTH)

/** The most rows the database gives for one search. */
export const SEARCH_LIMIT = 200

/** Each field is validated on its own: a bad value falls back to its default, the rest stay. */
export function parseSearchParams(params: URLSearchParams): SearchFilters {
  const get = <T>(key: string, schema: z.ZodType<T>): T | undefined => {
    const raw = params.get(key)
    if (raw === null || raw === '') return undefined
    const r = schema.safeParse(raw)
    return r.success ? r.data : undefined
  }
  const f: SearchFilters = {
    radiusKm: get('radius', radius) ?? DEFAULT_RADIUS_KM,
    mode: get('mode', mode) ?? 'any',
  }
  const la = get('lat', lat)
  const ln = get('lng', lng)
  if (la !== undefined && ln !== undefined) {
    f.lat = la
    f.lng = ln
  }
  const c = get('cause', cause)
  if (c) f.cause = c
  for (const key of ['country', 'region', 'city'] as const) {
    const v = get(key, place)
    if (v) f[key] = v
  }
  const from = get('from', day)
  if (from) f.from = from
  const to = get('to', day)
  if (to) f.to = to
  const days = get('days', weekdays)
  if (days) f.weekdays = days
  const q = get('q', queryText)
  if (q) f.q = q
  const s = get('sort', sort)
  if (s && s !== 'distance') f.sort = s
  return f
}

/** Returns a copy of `f` with the patch applied; `undefined` removes a key. */
export function patchFilters(
  f: SearchFilters,
  patch: { [K in keyof SearchFilters]?: SearchFilters[K] | undefined },
): SearchFilters {
  const merged = Object.entries({ ...f, ...patch }).filter(([, v]) => v !== undefined)
  return Object.fromEntries(merged) as unknown as SearchFilters
}

export function toSearchParams(f: SearchFilters): URLSearchParams {
  const p = new URLSearchParams()
  if (f.lat !== undefined && f.lng !== undefined) {
    p.set('lat', String(f.lat))
    p.set('lng', String(f.lng))
  }
  if (f.radiusKm !== DEFAULT_RADIUS_KM) p.set('radius', String(f.radiusKm))
  if (f.cause) p.set('cause', f.cause)
  if (f.country) p.set('country', f.country)
  if (f.region) p.set('region', f.region)
  if (f.city) p.set('city', f.city)
  if (f.mode !== 'any') p.set('mode', f.mode)
  if (f.from) p.set('from', f.from)
  if (f.to) p.set('to', f.to)
  if (f.weekdays?.length) p.set('days', f.weekdays.join(','))
  if (f.q) p.set('q', f.q)
  if (f.sort && f.sort !== 'distance') p.set('sort', f.sort)
  return p
}

/** How many fields of the filter panel are set: what a folded panel would hide. */
export function countPanelFilters(f: SearchFilters): number {
  return [
    searchCenter(f) && f.radiusKm !== DEFAULT_RADIUS_KM, // a place is searched whole
    f.city ?? f.region ?? f.country,
    f.mode !== 'any',
    f.from,
    f.to,
    f.weekdays?.length,
  ].filter(Boolean).length
}

/** Where the search is centred: the chosen point, nothing when a place is chosen, else central Bogotá. */
export function searchCenter(f: SearchFilters): { lat: number; lng: number } | undefined {
  if (f.lat !== undefined && f.lng !== undefined) return { lat: f.lat, lng: f.lng }
  if (f.city ?? f.region ?? f.country) return undefined
  return DEFAULT_CENTER
}

// Colombia keeps UTC-5 all year (no daylight saving), so a fixed offset is exact.
const BOGOTA_OFFSET = '-05:00'

export function toRpcArgs(f: SearchFilters): SearchArgs {
  const args: SearchArgs = { p_radius_km: f.radiusKm, p_mode: f.mode, p_limit: SEARCH_LIMIT }
  if (f.lat !== undefined && f.lng !== undefined) {
    args.p_lat = f.lat
    args.p_lng = f.lng
  }
  if (f.cause) args.p_cause = f.cause
  // The country alone means everything: only Colombia is listed, and remote rows name no country.
  if (f.country && (f.region ?? f.city)) args.p_country = f.country
  if (f.region) args.p_region = f.region
  if (f.city) args.p_city = f.city
  if (f.q) args.p_q = f.q
  if (f.weekdays?.length) args.p_weekdays = f.weekdays
  if (f.sort === 'date') args.p_sort = f.sort
  if (f.from) args.p_from = new Date(`${f.from}T00:00:00.000${BOGOTA_OFFSET}`).toISOString()
  if (f.to) args.p_to = new Date(`${f.to}T23:59:59.999${BOGOTA_OFFSET}`).toISOString()
  return args
}
