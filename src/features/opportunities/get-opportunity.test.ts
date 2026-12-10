import { expect, test } from 'vitest'

import { getOpportunity } from './get-opportunity'

import type { BackendClient } from '@/lib/backend/browser'

const ID = '7d3f1a2e-9b4c-4e1a-8f00-123456789abc'

function fakeClient(result: { data: unknown; error: { code: string } | null }) {
  const calls: string[] = []
  const chain = {
    select: () => chain,
    eq: (_col: string, value: string) => {
      calls.push(value)
      return chain
    },
    maybeSingle: () => Promise.resolve(result),
  }
  const client = { from: () => chain } as unknown as BackendClient
  return { client, calls }
}

test('returns null without calling the backend for a non-uuid id', async () => {
  const { client, calls } = fakeClient({ data: null, error: null })
  await expect(getOpportunity(client, 'abc')).resolves.toBeNull()
  await expect(getOpportunity(client, "1' or '1'='1")).resolves.toBeNull()
  expect(calls).toEqual([])
})

test('returns null when no row comes back', async () => {
  const { client, calls } = fakeClient({ data: null, error: null })
  await expect(getOpportunity(client, ID)).resolves.toBeNull()
  expect(calls).toEqual([ID])
})

test('throws when the backend errors', async () => {
  const { client } = fakeClient({ data: null, error: { code: '500' } })
  await expect(getOpportunity(client, ID)).rejects.toThrow('500')
})

test('keeps only future sessions, sorted', async () => {
  const s = (id: string, days: number) => ({
    id,
    starts_at: new Date(Date.now() + days * 86_400_000).toISOString(),
    ends_at: new Date(Date.now() + days * 86_400_000 + 3_600_000).toISOString(),
    spots_total: 10,
  })
  const row = { id: ID, title: 'T', sessions: [s('late', 9), s('past', -2), s('soon', 1)] }
  const { client } = fakeClient({ data: row, error: null })
  const got = await getOpportunity(client, ID)
  expect(got?.sessions.map((x) => x.id)).toEqual(['soon', 'late'])
})
