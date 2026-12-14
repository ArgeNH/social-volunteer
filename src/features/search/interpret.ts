import { z } from 'zod'

import { QUERY_MAX_LENGTH, type SearchFilters } from './filters'
import type { Place } from './search-opportunities'

import { CAUSES } from '@/lib/causes'
import { todayInBogota } from '@/lib/dates'

export const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]
export const WHEN = ['today', 'tomorrow', 'this_weekend', 'this_week', 'next_week', ...WEEKDAYS]

/** The outermost JSON object of a model's answer, which often comes in a code fence or a sentence. */
export function modelJson(raw: string): unknown {
  try {
    return JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
  } catch {
    return undefined
  }
}

/** What the model is asked to answer; any field it gets wrong is dropped on its own. */
const modelOutput = z.object({
  cause: z.enum(CAUSES).nullish().catch(null),
  place: z.string().trim().max(80).nullish().catch(null),
  mode: z.enum(['any', 'onsite', 'remote']).nullish().catch(null),
  when: z.enum(WHEN).nullish().catch(null),
  from: z.iso.date().nullish().catch(null),
  to: z.iso.date().nullish().catch(null),
  keywords: z.string().nullish().catch(null),
})

export type Interpretation = Pick<
  SearchFilters,
  'cause' | 'country' | 'region' | 'city' | 'mode' | 'from' | 'to' | 'q'
>

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

export function resolveWhen(when: string, today: string): [string, string] {
  const d = new Date(`${today}T00:00:00Z`).getUTCDay()
  const at = (n: number) => addDays(today, n)
  if (when === 'today') return [today, today]
  if (when === 'tomorrow') return [at(1), at(1)]
  if (when === 'this_week') return [today, at((7 - d) % 7)]
  if (when === 'this_weekend') return [at(d === 0 ? 0 : 6 - d), at((7 - d) % 7)]
  if (when === 'next_week') {
    const monday = (8 - d) % 7 || 7
    return [at(monday), at(monday + 6)]
  }
  const n = (WEEKDAYS.indexOf(when) - d + 7) % 7
  return [at(n), at(n)]
}

/**
 * Turns the model's raw answer into search filters plus keywords. `now` gives today in Bogotá,
 * which relative dates count from; a place not in `places` becomes a keyword. Null when the
 * answer is not valid JSON or says nothing usable: the caller then runs a simple search.
 */
export function interpretModelOutput(
  raw: string,
  now: Date,
  places: Pick<Place, 'country' | 'region' | 'city'>[],
): Interpretation | null {
  const r = modelOutput.safeParse(modelJson(raw))
  if (!r.success) return null
  const o = r.data

  const today = todayInBogota(now)
  let [from, to] = o.when ? resolveWhen(o.when, today) : [o.from, o.to]
  if (from && from < today) from = undefined
  if (to && (to < today || (from && to < from))) to = undefined

  const keywords = [o.keywords?.trim()]
  const place = o.place ? places.find((p) => fold(p.city) === fold(o.place ?? '')) : undefined
  if (o.place && !place) keywords.push(o.place)
  const q = keywords.filter(Boolean).join(' ').slice(0, QUERY_MAX_LENGTH)

  const f: Interpretation = { mode: o.mode ?? 'any' }
  if (o.cause) f.cause = o.cause
  if (place) Object.assign(f, { country: place.country, region: place.region, city: place.city })
  if (from) f.from = from
  if (to) f.to = to
  if (q) f.q = q
  if (Object.keys(f).length === 1 && f.mode === 'any') return null
  return f
}
