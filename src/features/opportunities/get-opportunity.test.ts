import { expect, test } from 'vitest'

import { getOpportunity } from './get-opportunity'

import type { BackendClient } from '@/lib/backend/browser'

const ID = '7d3f1a2e-9b4c-4e1a-8f00-123456789abc'

function fakeClient(
  result: { data: unknown; error: { code: string } | null },
  spots: { session_id: string; approved: number }[] = [],
) {
  const calls: string[] = []
  const rpcs: unknown[] = []
  const chain = {
    select: () => chain,
    eq: (_col: string, value: string) => {
      calls.push(value)
      return chain
    },
    maybeSingle: () => Promise.resolve(result),
  }
  const client = {
    from: () => chain,
    rpc: (_fn: string, args: unknown) => {
      rpcs.push(args)
      return Promise.resolve({ data: spots, error: null })
    },
  } as unknown as BackendClient
  return { client, calls, rpcs }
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
  expect(got?.allSessions.map((x) => x.id)).toEqual(['past', 'soon', 'late'])
})

test('preserves sorted past sessions in allSessions when no upcoming sessions remain', async () => {
  const s = (id: string, days: number) => ({
    id,
    starts_at: new Date(Date.now() + days * 86_400_000).toISOString(),
    ends_at: new Date(Date.now() + days * 86_400_000 + 3_600_000).toISOString(),
    spots_total: 10,
  })
  const row = { id: ID, title: 'T', sessions: [s('older', -5), s('recent', -1)] }
  const { client, rpcs } = fakeClient({ data: row, error: null })
  const got = await getOpportunity(client, ID)
  expect(got?.sessions).toEqual([])
  expect(got?.allSessions.map((x) => x.id)).toEqual(['older', 'recent'])
  expect(rpcs).toEqual([])
})

test('computes spots_left from session_spots', async () => {
  const at = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString()
  const s = (id: string, spots_total: number) => ({
    id,
    starts_at: at(1),
    ends_at: at(2),
    spots_total,
  })
  const row = { id: ID, title: 'T', sessions: [s('a', 5), s('b', 2), s('c', 3)] }
  const { client, rpcs } = fakeClient({ data: row, error: null }, [
    { session_id: 'a', approved: 2 },
    { session_id: 'b', approved: 3 },
  ])
  const got = await getOpportunity(client, ID)
  expect(rpcs).toEqual([{ p_session_ids: ['a', 'b', 'c'] }])
  expect(got?.sessions.map((x) => [x.id, x.spots_left])).toEqual([
    ['a', 3],
    ['b', 0],
    ['c', 3],
  ])
})
