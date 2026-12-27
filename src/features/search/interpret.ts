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
  // Asked for as text, but small models often send a list.
  keywords: z
    .union([z.string(), z.array(z.string()).transform((words) => words.join(' '))])
    .nullish()
    .catch(null),
})

export type Interpretation = Pick<
  SearchFilters,
  'cause' | 'country' | 'region' | 'city' | 'mode' | 'from' | 'to' | 'weekdays' | 'q'
>

export interface InterpretedSentence {
  filters: Interpretation
  /** A place the sentence names that no Voluntariado has; it travels inside `q`. */
  place?: string
}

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

const DAYS: Record<string, number> = {
  domingo: 0,
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
}
const DAY = `(?:${Object.keys(DAYS).join('|')})`
// "los lunes y miércoles", "every Tuesday, Thursday and Friday"
const REPEATED = new RegExp(
  `\\b(?:los|cada|every|each) ${DAY}s?(?:(?:,| y| e| o| and| or|, and|, or) (?:los )?${DAY}s?)*\\b`,
  'g',
)
// A plural repeats on its own; "lunes" to "viernes" are the same in both numbers.
const PLURAL = /\b(?:domingos|sabados|(?:sun|mon|tues|wednes|thurs|fri|satur)days)\b/g
const WEEKENDS = /\bfines de semana\b|\bweekends\b|\b(?:cada|every) (?:fin de semana|weekend)\b/
const WORKDAYS =
  /\bentre semana\b|\bweekdays\b|\blunes a viernes\b|\bmonday (?:to|through) friday\b/

/** The days a sentence repeats on ("los sábados", "on weekends"); none for "este sábado". */
export function recurringDays(text: string): number[] {
  const t = fold(text)
  const days = new Set<number>()
  for (const m of [...(t.match(REPEATED) ?? []), ...(t.match(PLURAL) ?? [])])
    for (const [name, n] of Object.entries(DAYS)) if (m.includes(name)) days.add(n)
  if (WEEKENDS.test(t)) [0, 6].forEach((n) => days.add(n))
  if (WORKDAYS.test(t)) [1, 2, 3, 4, 5].forEach((n) => days.add(n))
  return [...days].sort()
}

// The model sometimes answers with a date nobody asked for: it counts only next to words like these.
const MONTHS =
  'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|january|february|march|april|may|june|july|august|september|october|november|december'
const CALENDAR = new RegExp(`\\d|\\b(?:${MONTHS}|mes|meses|months?|navidad|christmas)\\b`)
const RELATIVE = new RegExp(
  `\\b(?:hoy|manana|today|tonight|tomorrow|finde|semanas?|weeks?|weekends?|${DAY}s?)\\b`,
)

const MODE_WORDS = {
  remote: /remot|virtual|online|en linea|a distancia|desde (?:mi )?casa|from home/,
  onsite: /presencial|en persona|in[- ]person|on-?site/,
}
const DATE_WORD = new RegExp(`^(?:fin|fines|${DAY}s?|semanas?|finde|weekends?|${MONTHS})$`)

/**
 * Turns the model's raw answer into search filters plus keywords. `now` gives today in Bogotá,
 * which relative dates count from; a place not in `places` becomes a keyword. A date, place or
 * mode that `text` never mentions is dropped. Null when the answer is not valid JSON or says nothing
 * usable: the caller then runs a simple search.
 */
export function interpretModelOutput(
  raw: string,
  now: Date,
  places: Pick<Place, 'country' | 'region' | 'city'>[],
  text: string,
): InterpretedSentence | null {
  const r = modelOutput.safeParse(modelJson(raw))
  if (!r.success) return null
  const o = r.data

  const today = todayInBogota(now)
  const said = fold(text)
  const weekdays = recurringDays(text)
  let from: string | null | undefined
  let to: string | null | undefined
  if (weekdays.length > 0) {
    // "los sábados" is no single date, whatever the model chose; "los sábados de enero" has a range.
    if (CALENDAR.test(said)) [from, to] = [o.from, o.to]
  } else if (CALENDAR.test(said) || RELATIVE.test(said)) {
    ;[from, to] = o.when ? resolveWhen(o.when, today) : [o.from, o.to]
  }
  if (from && from < today) from = undefined
  if (to && (to < today || (from && to < from))) to = undefined

  // Dates have their own filters; as keywords they would match any text that names a day.
  const keywords = (o.keywords ?? '').split(/\s+/).filter((w) => !DATE_WORD.test(fold(w)))
  const named = o.place && said.includes(fold(o.place)) ? o.place : undefined
  const place = named ? places.find((p) => fold(p.city) === fold(named)) : undefined
  const unknownPlace = place ? undefined : named
  if (unknownPlace) keywords.push(unknownPlace)
  const q = keywords.filter(Boolean).join(' ').slice(0, QUERY_MAX_LENGTH)

  const mode = o.mode && o.mode !== 'any' && MODE_WORDS[o.mode].test(said) ? o.mode : 'any'
  const f: Interpretation = { mode }
  if (o.cause) f.cause = o.cause
  if (place) Object.assign(f, { country: place.country, region: place.region, city: place.city })
  if (from) f.from = from
  if (to) f.to = to
  if (weekdays.length > 0) f.weekdays = weekdays
  if (q) f.q = q
  if (Object.keys(f).length === 1 && f.mode === 'any') return null
  return { filters: f, ...(unknownPlace ? { place: unknownPlace } : {}) }
}
