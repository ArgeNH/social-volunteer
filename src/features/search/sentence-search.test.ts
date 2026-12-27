import { expect, test } from 'vitest'

import type { SearchFilters } from './filters'
import { applySentence, widenSentence } from './sentence-search'

const base: SearchFilters = { radiusKm: 10, mode: 'any' }

test('a sentence replaces what the previous sentence set, never what was chosen by hand', () => {
  const previous = { mode: 'any', cause: 'animals', weekdays: [6], q: 'perros' } as const
  const current: SearchFilters = {
    ...base,
    ...previous,
    weekdays: [6],
    mode: 'remote',
    to: '2026-12-31',
  }
  expect(
    applySentence(current, { ...previous, weekdays: [6] }, { mode: 'any', q: 'leer' }),
  ).toEqual({ radiusKm: 10, mode: 'remote', to: '2026-12-31', q: 'leer' })
})

test('a place in the sentence replaces the point, and its dates replace the chosen ones', () => {
  const current: SearchFilters = { ...base, lat: 4, lng: -74, from: '2026-12-20', weekdays: [0] }
  expect(applySentence(current, null, { mode: 'onsite', city: 'Cali', to: '2026-12-31' })).toEqual({
    radiusKm: 10,
    mode: 'onsite',
    city: 'Cali',
    to: '2026-12-31',
  })
})

test('a cause guessed from the sentence and a repeated day never undo what was chosen by hand', () => {
  const current: SearchFilters = { ...base, cause: 'animals', to: '2026-12-31', weekdays: [0] }
  expect(applySentence(current, null, { mode: 'any', cause: 'health', weekdays: [2] })).toEqual({
    ...base,
    cause: 'animals',
    to: '2026-12-31',
    weekdays: [2],
  })
})

/** Counts results with a rule and records what was asked. */
function counter(hasResults: (f: SearchFilters) => boolean) {
  const asked: SearchFilters[] = []
  const count = (f: SearchFilters) => {
    asked.push(f)
    return Promise.resolve(hasResults(f) ? 1 : 0)
  }
  return { count, asked }
}

const sentence = {
  mode: 'any',
  cause: 'animals',
  city: 'Cali',
  weekdays: [6],
  q: 'perros',
} as const
const filters: SearchFilters = { ...base, ...sentence, weekdays: [6] }
const said = { filters: { ...sentence, weekdays: [6] } }

test('keeps everything when there are results', async () => {
  const { count, asked } = counter(() => true)
  expect(await widenSentence(filters, said, count)).toEqual({ filters, removed: [] })
  expect(asked).toHaveLength(1)
})

test('drops the keywords first, then the dates, and keeps cause, mode and place', async () => {
  const withoutQ = { ...base, cause: 'animals', city: 'Cali', weekdays: [6] }
  const a = await widenSentence(filters, said, counter((f) => !f.q).count)
  expect(a).toEqual({ filters: withoutQ, removed: ['keywords'] })
  const b = await widenSentence(filters, said, counter((f) => !f.q && !f.weekdays).count)
  expect(b).toEqual({
    filters: { ...base, cause: 'animals', city: 'Cali' },
    removed: ['keywords', 'dates'],
  })
})

test('changes nothing when widening does not help', async () => {
  expect(await widenSentence(filters, said, counter(() => false).count)).toEqual({
    filters,
    removed: [],
  })
})

test('never drops dates chosen by hand', async () => {
  const byHand: SearchFilters = { ...base, from: '2026-12-20', q: 'perros' }
  const { count, asked } = counter(() => false)
  await widenSentence(byHand, { filters: { mode: 'any', q: 'perros' } }, count)
  expect(asked.every((f) => f.from === '2026-12-20')).toBe(true)
})

test('a named place kept as a keyword survives', async () => {
  const f: SearchFilters = { ...base, q: 'perros Chapinero' }
  const r = await widenSentence(
    f,
    { filters: { mode: 'any', q: 'perros Chapinero' }, place: 'Chapinero' },
    counter((x) => x.q === 'Chapinero').count,
  )
  expect(r).toEqual({ filters: { ...base, q: 'Chapinero' }, removed: ['keywords'] })
})
