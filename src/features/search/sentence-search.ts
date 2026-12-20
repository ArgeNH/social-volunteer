import { patchFilters, type SearchFilters } from './filters'
import type { Interpretation, InterpretedSentence } from './interpret'

const DATE_KEYS = ['from', 'to', 'weekdays'] as const
const PLACE_KEYS = ['lat', 'lng', 'country', 'region', 'city'] as const
const SENTENCE_KEYS = ['cause', 'country', 'region', 'city', 'mode', 'q', ...DATE_KEYS] as const

const drop = (f: SearchFilters, keys: readonly (keyof SearchFilters)[]): SearchFilters =>
  // mode always has a value: its "nothing chosen" is `any`.
  patchFilters(f, Object.fromEntries(keys.map((k) => [k, k === 'mode' ? 'any' : undefined])))

/** The filters `sentence` set that still hold its value; any other was chosen by hand. */
const setBy = (sentence: Interpretation, current: SearchFilters) =>
  SENTENCE_KEYS.filter(
    (k) => sentence[k] !== undefined && String(sentence[k]) === String(current[k]),
  )

/** Puts a new sentence's filters over the current ones, minus what the previous sentence set. */
export function applySentence(
  current: SearchFilters,
  previous: Interpretation | null,
  next: Interpretation,
): SearchFilters {
  const { mode, cause, ...said } = next
  const byHand = drop(current, ['q', ...(previous ? setBy(previous, current) : [])])
  return patchFilters(
    drop(byHand, [
      // A single date replaces every date filter; a repeated day fits inside a chosen range.
      ...(next.from || next.to ? DATE_KEYS : []),
      ...(next.city ? PLACE_KEYS : []),
    ]),
    {
      ...said,
      // The model infers the cause, so one chosen by hand wins.
      ...(cause && !byHand.cause ? { cause } : {}),
      // `any` is the sentence saying nothing about it.
      ...(mode === 'any' ? {} : { mode }),
    },
  )
}

export type Removed = 'keywords' | 'dates'

/**
 * While a sentence finds nothing, drops its keywords and then its dates. Cause, mode, place and
 * whatever was chosen by hand stay; when that does not help either, nothing changes.
 */
export async function widenSentence(
  filters: SearchFilters,
  { filters: said, place }: InterpretedSentence,
  count: (f: SearchFilters) => Promise<number>,
): Promise<{ filters: SearchFilters; removed: Removed[] }> {
  const same = { filters, removed: [] }
  if ((await count(filters)) > 0) return same
  let f = filters
  const removed: Removed[] = []
  if (f.q !== place) {
    // A place the platform does not know travels as a keyword, and it was asked for.
    f = patchFilters(f, { q: place })
    removed.push('keywords')
    if ((await count(f)) > 0) return { filters: f, removed }
  }
  const dates = setBy(said, f).filter((k) => (DATE_KEYS as readonly string[]).includes(k))
  if (dates.length === 0) return same
  f = drop(f, dates)
  removed.push('dates')
  return (await count(f)) > 0 ? { filters: f, removed } : same
}
