import { expect, test } from 'vitest'

import { busiestCause, causeSearchHref, getLandingData } from './landing-data'

import type { BackendClient } from '@/lib/backend/browser'
import type { Cause } from '@/lib/causes'

const row = (id: string, cause: Cause, is_sample = false) => ({ id, cause, is_sample })

function fakeClient(rows: object[] | null, seen: unknown[] = []) {
  return {
    rpc: (_fn: string, args: unknown) => {
      seen.push(args)
      return Promise.resolve(
        rows ? { data: rows, error: null } : { data: null, error: { code: '500' } },
      )
    },
  } as unknown as BackendClient
}

test('groups real rows by cause, in order, without samples and at most 6 each', async () => {
  const health = Array.from({ length: 8 }, (_, i) => row(`h${String(i)}`, 'health'))
  const seen: unknown[] = []
  const d = await getLandingData(
    fakeClient([row('a', 'animals'), ...health, row('s', 'education', true)], seen),
  )
  expect(d?.animals).toMatchObject({ total: 1, rows: [{ id: 'a' }] })
  expect(d?.health.total).toBe(8)
  expect(d?.health.rows.map((r) => r.id)).toEqual(['h0', 'h1', 'h2', 'h3', 'h4', 'h5'])
  expect(d?.education).toEqual({ total: 0, rows: [] })
  // The whole country: a place and no centre, like the search the home links to.
  expect(seen).toEqual([expect.objectContaining({ p_country: 'CO' })])
  expect(seen[0]).not.toHaveProperty('p_lat')
  expect(causeSearchHref('health')).toBe('/buscar?cause=health&country=CO')
})

test('tells a failed load, or a client that cannot be created, from an empty cause', async () => {
  await expect(getLandingData(fakeClient(null))).resolves.toBeNull()
  await expect(
    getLandingData(() => {
      throw new Error('AMPLIFY_BACKEND_URL missing')
    }),
  ).resolves.toBeNull()
})

test('opens with the cause that has the most real rows, or the first one without data', async () => {
  const d = await getLandingData(
    fakeClient([row('a', 'animals'), row('b', 'emergencies'), row('c', 'emergencies')]),
  )
  expect(busiestCause(d)).toBe('emergencies')
  expect(busiestCause(null)).toBe('environment')
})
