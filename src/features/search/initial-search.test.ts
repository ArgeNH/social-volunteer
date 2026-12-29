import { describe, expect, test } from 'vitest'

import { DEFAULT_CENTER, DEFAULT_RADIUS_KM } from './filters'
import { loadInitialSearch, toUrlSearchParams } from './initial-search'
import type { Place, SearchResult } from './search-opportunities'

import type { BackendClient } from '@/lib/backend/browser'

interface RpcResponse {
  data: unknown
  error: { code: string } | null
}

function fakeClient(handlers: Record<string, RpcResponse>) {
  const calls: { fn: string; args: unknown }[] = []
  const client = {
    rpc: (fn: string, args?: unknown) => {
      calls.push({ fn, args })
      const response = handlers[fn] ?? { data: [], error: null }
      return Promise.resolve(response)
    },
  } as unknown as BackendClient
  return { client, calls }
}

const sampleOpportunity = {
  id: 'opp-1',
  title: 'Siembra en los cerros',
  organization_name: 'Bosque Vivo',
  cause: 'environment',
  is_remote: false,
  city: 'Bogotá',
  lat: 4.61,
  lng: -74.08,
  distance_km: 1.2,
  next_starts_at: '2026-12-20T14:00:00Z',
  next_ends_at: '2026-12-20T17:00:00Z',
  spots_left: 5,
  is_sample: false,
  source_url: null,
} as unknown as SearchResult

const samplePlace: Place = {
  country: 'Colombia',
  region: 'Bogotá D.C.',
  city: 'Bogotá',
  total: 3,
}

describe('toUrlSearchParams', () => {
  test('converts single and repeated query params while skipping undefined values', () => {
    const params = toUrlSearchParams({
      cause: 'animals',
      city: ['Bogotá', 'Medellín'],
      mode: undefined,
    })

    expect(params.toString()).toBe('cause=animals&city=Bogot%C3%A1&city=Medell%C3%ADn')
  })
})

describe('loadInitialSearch', () => {
  test('fetches default Bogotá-centered opportunities and places when unfiltered', async () => {
    const { client, calls } = fakeClient({
      search_opportunities: { data: [sampleOpportunity], error: null },
      opportunity_places: { data: [samplePlace], error: null },
    })

    const initial = await loadInitialSearch(client, {})

    expect(initial).toEqual({
      query: '',
      results: [sampleOpportunity],
      places: [samplePlace],
    })
    expect(calls).toEqual([
      {
        fn: 'search_opportunities',
        args: {
          p_lat: DEFAULT_CENTER.lat,
          p_lng: DEFAULT_CENTER.lng,
          p_radius_km: DEFAULT_RADIUS_KM,
          p_mode: 'any',
          p_limit: 200,
        },
      },
      {
        fn: 'opportunity_places',
        args: undefined,
      },
    ])
  })

  test('forwards filtered query params without Bogotá default center when a city is selected', async () => {
    const { client, calls } = fakeClient({
      search_opportunities: { data: [sampleOpportunity], error: null },
      opportunity_places: { data: [samplePlace], error: null },
    })

    const initial = await loadInitialSearch(client, {
      city: 'Medellín',
      cause: 'animals',
      mode: 'remote',
      radius: '25',
    })

    // In the app's own order: the host may sort the parameters before they get here.
    expect(initial.query).toBe('radius=25&cause=animals&city=Medell%C3%ADn&mode=remote')
    expect(initial.results).toEqual([sampleOpportunity])
    expect(initial.places).toEqual([samplePlace])
    expect(calls[0]).toEqual({
      fn: 'search_opportunities',
      args: {
        p_city: 'Medellín',
        p_cause: 'animals',
        p_mode: 'remote',
        p_radius_km: 25,
        p_limit: 200,
      },
    })
  })

  test('degrades gracefully when one RPC fails without discarding the other', async () => {
    const { client: searchFails } = fakeClient({
      search_opportunities: { data: null, error: { code: 'PGRST500' } },
      opportunity_places: { data: [samplePlace], error: null },
    })

    await expect(loadInitialSearch(searchFails, { cause: 'health' })).resolves.toEqual({
      query: 'cause=health',
      results: null,
      places: [samplePlace],
    })

    const { client: placesFail } = fakeClient({
      search_opportunities: { data: [sampleOpportunity], error: null },
      opportunity_places: { data: null, error: { code: 'PGRST500' } },
    })

    await expect(loadInitialSearch(placesFail, {})).resolves.toEqual({
      query: '',
      results: [sampleOpportunity],
      places: null,
    })
  })
})
