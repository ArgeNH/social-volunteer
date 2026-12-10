import { expect, test } from 'vitest'

import { setFavorite } from './favorites'

import type { BackendClient } from '@/lib/backend/browser'

function fakeClient(error: { code: string } | null = null) {
  const calls: unknown[][] = []
  const done = Promise.resolve({ data: null, error })
  const chain = {
    upsert: (...a: unknown[]) => (calls.push(['upsert', ...a]), done),
    delete: () => (calls.push(['delete']), chain),
    eq: (...a: unknown[]) => (calls.push(['eq', ...a]), done),
  }
  const client = {
    from: (t: string) => (calls.push(['from', t]), chain),
  } as unknown as BackendClient
  return { client, calls }
}

test('marking upserts and ignores duplicates', async () => {
  const { client, calls } = fakeClient()
  await setFavorite(client, 'o1', true)
  expect(calls).toEqual([
    ['from', 'favorites'],
    [
      'upsert',
      { opportunity_id: 'o1' },
      { onConflict: 'user_id,opportunity_id', ignoreDuplicates: true },
    ],
  ])
})

test('unmarking deletes by opportunity', async () => {
  const { client, calls } = fakeClient()
  await setFavorite(client, 'o1', false)
  expect(calls).toEqual([['from', 'favorites'], ['delete'], ['eq', 'opportunity_id', 'o1']])
})

test('throws with the error code', async () => {
  const { client } = fakeClient({ code: '42501' })
  await expect(setFavorite(client, 'o1', true)).rejects.toThrow('42501')
})
