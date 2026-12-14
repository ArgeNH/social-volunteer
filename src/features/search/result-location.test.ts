import { describe, expect, test } from 'vitest'

import { resultLocationLabel } from './result-location'

const labels = {
  remote: 'Remoto',
  distance: (km: number) => `a ${String(km)} km`,
}

describe('resultLocationLabel', () => {
  test('returns remote label for remote opportunities even if city or distance is present', () => {
    expect(resultLocationLabel({ is_remote: true, distance_km: null, city: null }, labels)).toBe(
      'Remoto',
    )
    expect(resultLocationLabel({ is_remote: true, distance_km: 3.2, city: 'Bogotá' }, labels)).toBe(
      'Remoto',
    )
  })

  test('returns formatted distance (with city when present) for in-person opportunities with distance', () => {
    expect(
      resultLocationLabel({ is_remote: false, distance_km: 2.5, city: 'Bogotá' }, labels),
    ).toBe('a 2.5 km · Bogotá')
    expect(resultLocationLabel({ is_remote: false, distance_km: 0, city: null }, labels)).toBe(
      'a 0 km',
    )
  })

  test('returns city (never remote) for in-person opportunities without distance', () => {
    expect(
      resultLocationLabel({ is_remote: false, distance_km: null, city: 'Bogotá' }, labels),
    ).toBe('Bogotá')
  })

  test('returns null for in-person opportunities without distance or city', () => {
    expect(
      resultLocationLabel({ is_remote: false, distance_km: null, city: null }, labels),
    ).toBeNull()
    expect(
      resultLocationLabel({ is_remote: false, distance_km: null, city: '   ' }, labels),
    ).toBeNull()
  })
})
