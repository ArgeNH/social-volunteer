import { expect, test } from 'vitest'

import { ensureProfile } from './ensure-profile'

import type { BackendClient } from '@/lib/backend/browser'

function fakeClient(error: { code: string } | null) {
  const calls: { table: string; row: unknown; opts: unknown }[] = []
  const client = {
    from: (table: string) => ({
      upsert: (row: unknown, opts: unknown) => {
        calls.push({ table, row, opts })
        return Promise.resolve({ error })
      },
    }),
  } as unknown as BackendClient
  return { client, calls }
}

test('creates the profile without overwriting an existing one', async () => {
  const { client, calls } = fakeClient(null)
  await ensureProfile(client, { id: 'u1', name: 'Ana' }, 'en')
  expect(calls).toHaveLength(1)
  expect(calls[0]?.table).toBe('profiles')
  expect(calls[0]?.row).toMatchObject({ user_id: 'u1', display_name: 'Ana', locale: 'en' })
  expect(calls[0]?.opts).toEqual({ onConflict: 'user_id', ignoreDuplicates: true })
})

test('throws on a backend error', async () => {
  const { client } = fakeClient({ code: '42501' })
  await expect(ensureProfile(client, { id: 'u1' }, 'es')).rejects.toThrow()
})

test('ensureProfile sends privacy_accepted_at as an ISO timestamp', async () => {
  const { client, calls } = fakeClient(null)
  const before = Date.now()
  await ensureProfile(client, { id: 'u1' }, 'es')
  const row = calls[0]?.row as { privacy_accepted_at?: string }
  expect(row.privacy_accepted_at).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/)
  expect(Date.parse(row.privacy_accepted_at ?? '')).toBeGreaterThanOrEqual(before)
})

test('ensureProfile records the 18+ confirmation made with the privacy consent', async () => {
  const { client, calls } = fakeClient(null)
  await ensureProfile(client, { id: 'u1' }, 'es')
  const row = calls[0]?.row as { privacy_accepted_at?: string; adult_confirmed_at?: string }
  expect(row.adult_confirmed_at).toBe(row.privacy_accepted_at)
  expect(row.adult_confirmed_at).toMatch(/Z$/)
})
