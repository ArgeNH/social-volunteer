import { describe, expect, test } from 'vitest'

import { interpretModelOutput } from './interpret'

const places = [
  { country: 'Colombia', region: 'Bogotá D.C.', city: 'Bogotá', total: 12 },
  { country: 'Colombia', region: 'Cundinamarca', city: 'Chía', total: 2 },
]
// 22:00 on Friday 18 December in Bogotá, already Saturday 19 in UTC.
const fridayNight = new Date('2026-12-19T03:00:00Z')

const out = (o: Record<string, unknown>) => JSON.stringify(o)

describe('interpretModelOutput', () => {
  test('"algo con animales este sábado en Chapinero": cause, that Saturday, place as keyword', () => {
    const raw = out({ cause: 'animals', place: 'Chapinero', when: 'saturday', keywords: '' })
    expect(interpretModelOutput(raw, fridayNight, places)).toEqual({
      cause: 'animals',
      mode: 'any',
      from: '2026-12-19',
      to: '2026-12-19',
      q: 'Chapinero',
    })
  })

  test('a known place fills country, region and city, ignoring accents and case', () => {
    const raw = out({ place: 'chia', keywords: 'huerta' })
    expect(interpretModelOutput(raw, fridayNight, places)).toEqual({
      country: 'Colombia',
      region: 'Cundinamarca',
      city: 'Chía',
      mode: 'any',
      q: 'huerta',
    })
  })

  test('relative days count from today in Bogotá, not UTC', () => {
    const at = (when: string) =>
      interpretModelOutput(out({ when }), fridayNight, places) ?? { from: '', to: '' }
    expect(at('today')).toMatchObject({ from: '2026-12-18', to: '2026-12-18' })
    expect(at('tomorrow')).toMatchObject({ from: '2026-12-19', to: '2026-12-19' })
    expect(at('friday')).toMatchObject({ from: '2026-12-18', to: '2026-12-18' })
    expect(at('monday')).toMatchObject({ from: '2026-12-21', to: '2026-12-21' })
    expect(at('this_weekend')).toMatchObject({ from: '2026-12-19', to: '2026-12-20' })
    expect(at('next_week')).toMatchObject({ from: '2026-12-21', to: '2026-12-27' })
  })

  test('this weekend on a Sunday is just today', () => {
    const sunday = new Date('2026-12-20T15:00:00Z')
    expect(interpretModelOutput(out({ when: 'this_weekend' }), sunday, places)).toMatchObject({
      from: '2026-12-20',
      to: '2026-12-20',
    })
  })

  test('explicit dates are kept, past or inverted ones dropped', () => {
    expect(
      interpretModelOutput(out({ from: '2026-12-24', to: '2026-12-31' }), fridayNight, places),
    ).toMatchObject({ from: '2026-12-24', to: '2026-12-31' })
    expect(
      interpretModelOutput(
        out({ from: '2026-12-01', to: '2026-12-10', keywords: 'x y' }),
        fridayNight,
        places,
      ),
    ).toEqual({ mode: 'any', q: 'x y' })
    expect(
      interpretModelOutput(out({ from: '2026-12-24', to: '2026-12-20' }), fridayNight, places),
    ).toEqual({ mode: 'any', from: '2026-12-24' })
  })

  test('a cause outside the list is dropped, the rest kept', () => {
    expect(
      interpretModelOutput(out({ cause: 'sports', mode: 'remote' }), fridayNight, places),
    ).toEqual({ mode: 'remote' })
  })

  test('accepts JSON wrapped in a code fence', () => {
    const raw = '```json\n' + out({ cause: 'education' }) + '\n```'
    expect(interpretModelOutput(raw, fridayNight, places)).toEqual({
      cause: 'education',
      mode: 'any',
    })
  })

  test('broken or empty answers give null', () => {
    expect(interpretModelOutput('{"cause": "animals"', fridayNight, places)).toBeNull()
    expect(interpretModelOutput('no sé', fridayNight, places)).toBeNull()
    expect(interpretModelOutput('[1, 2]', fridayNight, places)).toBeNull()
    expect(interpretModelOutput(out({}), fridayNight, places)).toBeNull()
    expect(
      interpretModelOutput(out({ cause: 'nope', when: 'someday' }), fridayNight, places),
    ).toBeNull()
  })

  test('keywords are capped at 300 characters', () => {
    const r = interpretModelOutput(out({ keywords: 'a'.repeat(400) }), fridayNight, places)
    expect(r?.q).toHaveLength(300)
  })
})
