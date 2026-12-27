import { describe, expect, test } from 'vitest'

import { getMyProfile, updateMyProfile } from './profile-service'

import type { BackendClient } from '@/lib/backend/browser'

function fakeSelectClient(result: { data: unknown; error: { code: string } | null }) {
  const filters: [string, unknown][] = []
  let table = ''
  const chain = {
    select: () => chain,
    eq: (col: string, val: unknown) => {
      filters.push([col, val])
      return chain
    },
    maybeSingle: () => Promise.resolve(result),
  }
  const client = {
    from: (name: string) => {
      table = name
      return chain
    },
  } as unknown as BackendClient
  return { client, filters, getTable: () => table }
}

function fakeUpdateClient(result: { data: unknown; error: { code: string } | null }) {
  const filters: [string, unknown][] = []
  let table = ''
  let written: unknown
  const chain = {
    update: (payload: unknown) => {
      written = payload
      return chain
    },
    eq: (col: string, val: unknown) => {
      filters.push([col, val])
      return chain
    },
    select: () => chain,
    single: () => Promise.resolve(result),
  }
  const client = {
    from: (name: string) => {
      table = name
      return chain
    },
  } as unknown as BackendClient
  return { client, filters, getTable: () => table, getWritten: () => written }
}

describe('getMyProfile', () => {
  test('reads the signed-in user profile row and normalizes locale', async () => {
    const { client, filters, getTable } = fakeSelectClient({
      data: {
        display_name: 'Ana',
        locale: 'en',
        home_city: 'Bogotá',
        home_lat: 4.6097,
        home_lng: -74.0817,
        favorite_causes: ['education'],
        digest_opt_in: true,
      },
      error: null,
    })

    const profile = await getMyProfile(client, 'user-1')

    expect(getTable()).toBe('profiles')
    expect(filters).toEqual([['user_id', 'user-1']])
    expect(profile).toEqual({
      display_name: 'Ana',
      locale: 'en',
      home_city: 'Bogotá',
      home_lat: 4.6097,
      home_lng: -74.0817,
      favorite_causes: ['education'],
      digest_opt_in: true,
    })
  })

  test('returns null when no row exists and throws on backend error', async () => {
    const empty = fakeSelectClient({ data: null, error: null })
    expect(await getMyProfile(empty.client, 'user-1')).toBeNull()

    const failing = fakeSelectClient({ data: null, error: { code: '42501' } })
    await expect(getMyProfile(failing.client, 'user-1')).rejects.toThrow('42501')
  })
})

describe('updateMyProfile', () => {
  test('updates the profile row scoped to user_id and returns the saved preferences', async () => {
    const payload = {
      display_name: 'Ana María',
      locale: 'es' as const,
      home_city: null,
      home_lat: null,
      home_lng: null,
      favorite_causes: ['environment' as const],
      digest_opt_in: false,
    }
    const { client, filters, getTable, getWritten } = fakeUpdateClient({
      data: payload,
      error: null,
    })

    const saved = await updateMyProfile(client, 'user-1', payload)

    expect(getTable()).toBe('profiles')
    expect(filters).toEqual([['user_id', 'user-1']])
    expect(getWritten()).toEqual(payload)
    expect(saved).toEqual(payload)
  })

  test('throws when the backend update fails', async () => {
    const { client } = fakeUpdateClient({ data: null, error: { code: '42501' } })
    await expect(
      updateMyProfile(client, 'user-1', {
        display_name: 'Ana',
        locale: 'es',
        home_city: null,
        home_lat: null,
        home_lng: null,
        favorite_causes: [],
        digest_opt_in: false,
      }),
    ).rejects.toThrow('42501')
  })
})
