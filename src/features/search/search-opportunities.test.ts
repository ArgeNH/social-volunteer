import { expect, test } from 'vitest'

import { parseSearchParams, toRpcArgs } from './filters'
import { searchOpportunities } from './search-opportunities'

import type { BackendClient } from '@/lib/backend/browser'

function fakeClient(result: { data: unknown; error: { code: string } | null }) {
  const calls: { fn: string; args: unknown }[] = []
  const client = {
    rpc: (fn: string, args: unknown) => {
      calls.push({ fn, args })
      return Promise.resolve(result)
    },
  } as unknown as BackendClient
  return { client, calls }
}

const filters = parseSearchParams(new URLSearchParams('lat=4.6&lng=-74.1&radius=3&mode=onsite'))

test('calls search_opportunities with toRpcArgs(filters)', async () => {
  const rows = [{ id: 'a' }]
  const { client, calls } = fakeClient({ data: rows, error: null })
  await expect(searchOpportunities(client, filters)).resolves.toEqual(rows)
  expect(calls).toEqual([{ fn: 'search_opportunities', args: toRpcArgs(filters) }])
})

test('throws with the error code when the rpc fails', async () => {
  const { client } = fakeClient({ data: null, error: { code: 'PGRST202' } })
  await expect(searchOpportunities(client, filters)).rejects.toThrow('PGRST202')
})

test('keeps every row the database matched for the keywords', async () => {
  const rows = [{ id: 'a', title: 'Tutorías', org_name: 'Org', city: null, cause: 'education' }]
  const { client } = fakeClient({ data: rows, error: null })
  const q = parseSearchParams(new URLSearchParams('q=matematicas'))
  await expect(searchOpportunities(client, q)).resolves.toEqual(rows)
})
