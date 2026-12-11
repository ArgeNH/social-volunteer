import { DEFAULT_RADIUS_KM, patchFilters, toSearchParams } from '@/features/search/filters'
import type { Cause } from '@/lib/causes'

export type When = 'any' | 'weekend' | 'week' | 'month'

const DAY = 86_400_000
// Colombia keeps UTC-5 all year (no daylight saving), so a fixed offset is exact.
const BOGOTA_OFFSET = 5 * 3_600_000

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** The days a "when" choice covers, as YYYY-MM-DD in Bogotá. */
export function dateRange(when: When, now: Date): { from?: string; to?: string } {
  const local = new Date(now.getTime() - BOGOTA_OFFSET)
  const today = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())
  const weekday = local.getUTCDay() // 0 = Sunday
  switch (when) {
    case 'any':
      return {}
    case 'week':
      return { from: iso(today), to: iso(today + 6 * DAY) }
    case 'month':
      return {
        from: iso(today),
        to: iso(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0)),
      }
    case 'weekend': {
      if (weekday === 0) return { from: iso(today), to: iso(today) }
      const saturday = today + (6 - weekday) * DAY
      return { from: iso(saturday), to: iso(saturday + DAY) }
    }
  }
}

/** The /buscar query for the map's three-part search: always onsite, like the pins it shows. */
export function exploreQuery(
  s: { cause?: Cause | undefined; radiusKm: number; when: When },
  now: Date,
): string {
  const base = { radiusKm: DEFAULT_RADIUS_KM, mode: 'any' as const }
  return toSearchParams(
    patchFilters(base, {
      cause: s.cause,
      radiusKm: s.radiusKm,
      mode: 'onsite',
      ...dateRange(s.when, now),
    }),
  ).toString()
}
