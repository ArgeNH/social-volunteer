import { describe, expect, test } from 'vitest'

import {
  countPanelFilters,
  DEFAULT_CENTER,
  DEFAULT_RADIUS_KM,
  searchCenter,
  parseSearchParams,
  patchFilters,
  toRpcArgs,
  toSearchParams,
} from './filters'

const full =
  'lat=4.65&lng=-74.06&radius=5&cause=animals&city=Bogot%C3%A1&mode=onsite&from=2026-12-20&to=2026-12-31'

describe('parseSearchParams', () => {
  test('parses a full query', () => {
    expect(parseSearchParams(new URLSearchParams(full))).toEqual({
      lat: 4.65,
      lng: -74.06,
      radiusKm: 5,
      cause: 'animals',
      city: 'Bogotá',
      mode: 'onsite',
      from: '2026-12-20',
      to: '2026-12-31',
    })
  })

  test('falls back to defaults on invalid values', () => {
    const p = (q: string) => parseSearchParams(new URLSearchParams(q))
    expect(p('radius=abc').radiusKm).toBe(DEFAULT_RADIUS_KM)
    expect(p('radius=5000').radiusKm).toBe(100)
    expect(p('radius=0').radiusKm).toBe(1)
    expect(p('cause=foo').cause).toBeUndefined()
    expect(p('lat=999&lng=-74').lat).toBeUndefined()
    expect(p('lng=-74').lng).toBeUndefined()
    expect(p('mode=x').mode).toBe('any')
    expect(p('from=2026-13-40').from).toBeUndefined()
    // one bad field does not discard the others
    expect(p('radius=abc&cause=health').cause).toBe('health')
    expect(p('')).toEqual({ radiusKm: DEFAULT_RADIUS_KM, mode: 'any' })
  })
})

test('keeps keywords up to 300 characters and drops longer ones', () => {
  const p = (q: string) => parseSearchParams(new URLSearchParams({ q }))
  expect(p('  educación  ').q).toBe('educación')
  expect(p('a'.repeat(300)).q).toHaveLength(300)
  expect(p('a'.repeat(301)).q).toBeUndefined()
})

test('days of the week travel in the URL and reach the database', () => {
  const p = (q: string) => parseSearchParams(new URLSearchParams(q))
  expect(p('days=6,0,6').weekdays).toEqual([0, 6])
  expect(p('days=7').weekdays).toBeUndefined()
  expect(p('days=').weekdays).toBeUndefined()
  expect(p(toSearchParams(p('days=0,6')).toString())).toEqual(p('days=0,6'))
  expect(toRpcArgs(p('days=6')).p_weekdays).toEqual([6])
})

describe('toSearchParams', () => {
  test('round-trips through toSearchParams', () => {
    const f = parseSearchParams(new URLSearchParams(full))
    expect(parseSearchParams(toSearchParams(f))).toEqual(f)
    expect(toSearchParams(parseSearchParams(new URLSearchParams())).toString()).toBe('')
  })
})

describe('toRpcArgs', () => {
  test('passes keywords as p_q', () => {
    expect(toRpcArgs(parseSearchParams(new URLSearchParams('q=educación'))).p_q).toBe('educación')
  })

  test('passes the chosen order as p_sort', () => {
    expect(toRpcArgs(parseSearchParams(new URLSearchParams('sort=date'))).p_sort).toBe('date')
  })

  test('maps dates to Bogotá day bounds', () => {
    const args = toRpcArgs(parseSearchParams(new URLSearchParams(full)))
    expect(args).toEqual({
      p_lat: 4.65,
      p_lng: -74.06,
      p_radius_km: 5,
      p_cause: 'animals',
      p_city: 'Bogotá',
      p_mode: 'onsite',
      p_from: '2026-12-20T05:00:00.000Z',
      p_to: '2027-01-01T04:59:59.999Z',
      p_limit: 200,
    })
    expect(toRpcArgs(parseSearchParams(new URLSearchParams()))).toEqual({
      p_radius_km: DEFAULT_RADIUS_KM,
      p_mode: 'any',
      p_limit: 200,
    })
  })
})

describe('patchFilters', () => {
  test('sets values and removes keys patched with undefined', () => {
    const f = parseSearchParams(new URLSearchParams('cause=health&city=Bogotá'))
    const next = patchFilters(f, { cause: undefined, radiusKm: 25 })
    expect(next).toEqual({ radiusKm: 25, mode: 'any', city: 'Bogotá' })
    expect('cause' in next).toBe(false)
    expect(f.cause).toBe('health')
  })
})

test('searchCenter: default centre only when neither a centre nor a place is chosen', () => {
  expect(searchCenter(parseSearchParams(new URLSearchParams('')))).toEqual(DEFAULT_CENTER)
  expect(searchCenter(parseSearchParams(new URLSearchParams('lat=6.25&lng=-75.56')))).toEqual({
    lat: 6.25,
    lng: -75.56,
  })
  // A chosen place searches the whole place, not 10 km around Bogotá.
  expect(searchCenter(parseSearchParams(new URLSearchParams('city=Medellín')))).toBeUndefined()
})

test('countPanelFilters: one per field changed in the panel, none for what shows outside it', () => {
  const count = (q: string) => countPanelFilters(parseSearchParams(new URLSearchParams(q)))
  expect(count('')).toBe(0)
  // Cause, keywords and order have their own controls; "near me" only moves the centre.
  expect(count('cause=health&q=leer&sort=date&lat=4.65&lng=-74.06')).toBe(0)
  expect(count('radius=25')).toBe(1)
  expect(count('country=CO&region=Antioquia&city=Medellín')).toBe(1)
  expect(count('days=0,6')).toBe(1)
  // A place is searched whole, so the radius does nothing there.
  expect(count('radius=25&city=Cali')).toBe(1)
  expect(count('radius=5&city=Cali&mode=onsite&from=2026-12-20&to=2026-12-31&days=6')).toBe(5)
})

test('the whole country is every row: a country alone sends no place and has no centre', () => {
  const f = parseSearchParams(new URLSearchParams('country=CO'))
  expect(toRpcArgs({ ...f, ...searchCenter(f) })).toEqual({
    p_radius_km: 10,
    p_mode: 'any',
    p_limit: 200,
  })
  const city = parseSearchParams(new URLSearchParams('country=CO&region=Antioquia&city=Medellín'))
  expect(toRpcArgs(city)).toMatchObject({ p_country: 'CO', p_city: 'Medellín' })
})
