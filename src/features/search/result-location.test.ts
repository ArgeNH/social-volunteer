import { describe, expect, test } from 'vitest'

import { resultLocationLabel } from './result-location'

const labels = {
  remote: 'Remoto',
  severalCities: 'Varias ciudades',
  distance: (km: number) => `a ${String(km)} km`,
}

describe('resultLocationLabel', () => {
  test('returns remote label for remote opportunities even if city or distance is present', () => {
    expect(
      resultLocationLabel({ is_remote: true, distance_km: null, city: null, lat: 4.6 }, labels),
    ).toBe('Remoto')
    expect(
      resultLocationLabel({ is_remote: true, distance_km: 3.2, city: 'Bogotá', lat: 4.6 }, labels),
    ).toBe('Remoto')
  })

  test('returns formatted distance (with city when present) for in-person opportunities with distance', () => {
    expect(
      resultLocationLabel({ is_remote: false, distance_km: 2.5, city: 'Bogotá', lat: 4.6 }, labels),
    ).toBe('a 2.5 km · Bogotá')
    expect(
      resultLocationLabel({ is_remote: false, distance_km: 0, city: null, lat: 4.6 }, labels),
    ).toBe('a 0 km')
  })

  test('returns city (never remote) for in-person opportunities without distance', () => {
    expect(
      resultLocationLabel(
        { is_remote: false, distance_km: null, city: 'Bogotá', lat: 4.6 },
        labels,
      ),
    ).toBe('Bogotá')
  })

  test('returns null for in-person opportunities without distance or city', () => {
    expect(
      resultLocationLabel({ is_remote: false, distance_km: null, city: null, lat: 4.6 }, labels),
    ).toBeNull()
    expect(
      resultLocationLabel({ is_remote: false, distance_km: null, city: '   ', lat: 4.6 }, labels),
    ).toBeNull()
  })

  test('names several cities only when the source gives neither a city nor a point', () => {
    const nowhere = { is_remote: false, distance_km: null, city: null, lat: null }
    expect(resultLocationLabel(nowhere, labels)).toBe('Varias ciudades')
    expect(resultLocationLabel({ ...nowhere, city: 'Cali' }, labels)).toBe('Cali')
    expect(resultLocationLabel({ ...nowhere, is_remote: true }, labels)).toBe('Remoto')
  })
})
