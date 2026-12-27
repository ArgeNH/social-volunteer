import { describe, expect, test } from 'vitest'

import { profileSchema, toProfileUpdate } from './schema'

describe('profileSchema', () => {
  test('parses valid profile preferences and deduplicates favorite_causes', () => {
    const parsed = profileSchema.safeParse({
      display_name: '  Ana María  ',
      locale: 'en',
      home_city: '  Medellín  ',
      favorite_causes: ['education', 'environment', 'education'],
      digest_opt_in: true,
    })

    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data).toEqual({
        display_name: 'Ana María',
        locale: 'en',
        home_city: 'Medellín',
        favorite_causes: ['education', 'environment'],
        digest_opt_in: true,
      })
    }
  })

  test('normalizes blank home_city to null', () => {
    const parsed = profileSchema.safeParse({
      display_name: 'Carlos',
      locale: 'es',
      home_city: '   ',
      favorite_causes: [],
      digest_opt_in: false,
    })

    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.home_city).toBeNull()
    }
  })

  test('rejects invalid display_name, locale, home_city, or cause', () => {
    expect(
      profileSchema.safeParse({
        display_name: 'A',
        locale: 'es',
        home_city: '',
        favorite_causes: [],
        digest_opt_in: false,
      }).success,
    ).toBe(false)

    expect(
      profileSchema.safeParse({
        display_name: 'Ana',
        locale: 'fr',
        home_city: '',
        favorite_causes: [],
        digest_opt_in: false,
      }).success,
    ).toBe(false)

    expect(
      profileSchema.safeParse({
        display_name: 'Ana',
        locale: 'es',
        home_city: 'x'.repeat(81),
        favorite_causes: [],
        digest_opt_in: false,
      }).success,
    ).toBe(false)

    expect(
      profileSchema.safeParse({
        display_name: 'Ana',
        locale: 'es',
        home_city: '',
        favorite_causes: ['not_a_cause'],
        digest_opt_in: false,
      }).success,
    ).toBe(false)
  })
})

describe('toProfileUpdate', () => {
  test('sets home_city, home_lat, and home_lng to null when home_city is cleared', () => {
    const payload = toProfileUpdate(
      {
        display_name: 'Ana',
        locale: 'es',
        home_city: null,
        favorite_causes: ['health'],
        digest_opt_in: true,
      },
      { city: 'Bogotá', lat: 4.6097, lng: -74.0817 },
    )

    expect(payload).toEqual({
      display_name: 'Ana',
      locale: 'es',
      home_city: null,
      home_lat: null,
      home_lng: null,
      favorite_causes: ['health'],
      digest_opt_in: true,
    })
  })

  test('writes resolved city and coordinates when home_city is present', () => {
    const payload = toProfileUpdate(
      {
        display_name: 'Ana',
        locale: 'en',
        home_city: 'Bogota',
        favorite_causes: ['animals', 'education'],
        digest_opt_in: true,
      },
      { city: 'Bogotá', lat: 4.6097, lng: -74.0817 },
    )

    expect(payload).toEqual({
      display_name: 'Ana',
      locale: 'en',
      home_city: 'Bogotá',
      home_lat: 4.6097,
      home_lng: -74.0817,
      favorite_causes: ['animals', 'education'],
      digest_opt_in: true,
    })
    expect('is_admin' in payload).toBe(false)
    expect('user_id' in payload).toBe(false)
  })
})
