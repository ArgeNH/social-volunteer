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
  expect(calls).toEqual([
    {
      table: 'profiles',
      row: { user_id: 'u1', display_name: 'Ana', locale: 'en' },
      opts: { onConflict: 'user_id', ignoreDuplicates: true },
    },
  ])
})

test('throws on a backend error', async () => {
  const { client } = fakeClient({ code: '42501' })
  await expect(ensureProfile(client, { id: 'u1' }, 'es')).rejects.toThrow()
})
