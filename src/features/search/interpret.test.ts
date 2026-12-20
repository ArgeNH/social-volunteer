import { describe, expect, test } from 'vitest'

import { interpretModelOutput as interpret, recurringDays } from './interpret'

const places = [
  { country: 'Colombia', region: 'Bogotá D.C.', city: 'Bogotá', total: 12 },
  { country: 'Colombia', region: 'Cundinamarca', city: 'Chía', total: 2 },
]
// 22:00 on Friday 18 December in Bogotá, already Saturday 19 in UTC.
const fridayNight = new Date('2026-12-19T03:00:00Z')

// Filters only; `text` says enough for every place and date the cases below use.
const said = 'hoy, 24 de diciembre, en Chía o Chapinero, remoto'
const interpretModelOutput = (raw: string, now: Date, p: typeof places, text = said) =>
  interpret(raw, now, p, text)?.filters ?? null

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

describe('only what the sentence says', () => {
  const ask = (text: string, o: Record<string, unknown>) =>
    interpret(out(o), fridayNight, places, text)

  test('a recurring day filters by weekday, whatever date the model made up', () => {
    const model = {
      cause: 'education',
      when: 'saturday',
      from: '2026-12-19',
      to: '2026-12-19',
      keywords: 'leer niños',
    }
    const filters = { cause: 'education', mode: 'any', weekdays: [6], q: 'leer niños' }
    expect(ask('quiero enseñar a leer a niños los sábados', model)?.filters).toEqual(filters)
    expect(ask('teach kids to read on Saturdays', model)?.filters).toEqual(filters)
  })

  test('a single day stays a date', () => {
    expect(ask('ayudar este sábado', { when: 'saturday' })?.filters).toEqual({
      mode: 'any',
      from: '2026-12-19',
      to: '2026-12-19',
    })
  })

  test('a recurring day keeps an explicit range', () => {
    const r = ask('los sábados de enero', { from: '2027-01-01', to: '2027-01-31' })
    expect(r?.filters).toEqual({
      mode: 'any',
      weekdays: [6],
      from: '2027-01-01',
      to: '2027-01-31',
    })
  })

  test('a date, a place or a mode the sentence never names is dropped', () => {
    const r = ask('algo al aire libre para conocer gente', {
      place: 'Bogotá',
      mode: 'remote',
      when: 'this_weekend',
      from: '2026-12-19',
      keywords: 'aire libre',
    })
    expect(r).toEqual({ filters: { mode: 'any', q: 'aire libre' } })
  })

  test('keywords sent as a list count, without the words of the date', () => {
    const r = ask('ayudar con perros este fin de semana', {
      when: 'this_weekend',
      keywords: ['perros', 'fin', 'semana'],
    })
    expect(r?.filters).toEqual({ mode: 'any', from: '2026-12-19', to: '2026-12-20', q: 'perros' })
  })

  test('a named place without results of its own is kept apart from the keywords', () => {
    expect(ask('perros en Chapinero', { place: 'Chapinero', keywords: 'perros' })).toEqual({
      filters: { mode: 'any', q: 'perros Chapinero' },
      place: 'Chapinero',
    })
  })
})

test.each([
  ['los sábados', [6]],
  ['todos los lunes y miércoles', [1, 3]],
  ['cada domingo', [0]],
  ['every Tuesday, Thursday and Friday', [2, 4, 5]],
  ['on Saturdays', [6]],
  ['los fines de semana', [0, 6]],
  ['on weekends', [0, 6]],
  ['entre semana', [1, 2, 3, 4, 5]],
  ['de lunes a viernes', [1, 2, 3, 4, 5]],
  ['este sábado', []],
  ['el próximo lunes', []],
  ['this weekend', []],
  ['este fin de semana', []],
  ['algo con perros', []],
])('recurringDays(%s)', (text, days) => {
  expect(recurringDays(text)).toEqual(days)
})
