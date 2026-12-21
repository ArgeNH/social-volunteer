import { afterEach, describe, expect, test, vi } from 'vitest'

import { EMPTY_IMPACT_SUMMARY, getImpactSummary, loadImpactSummary } from './get-impact-summary'

import type { BackendClient } from '@/lib/backend/browser'

function fakeRpcClient(result: {
  data: unknown
  error: { code?: string; message?: string } | null
}) {
  let calledWith = ''
  const client = {
    rpc: (name: string) => {
      calledWith = name
      return Promise.resolve(result)
    },
  } as unknown as BackendClient
  return { client, getCalledWith: () => calledWith }
}

describe('getImpactSummary', () => {
  test('calls impact_summary RPC and maps aggregates, cause breakdown, and city/remote breakdown', async () => {
    const { client, getCalledWith } = fakeRpcClient({
      data: {
        confirmed_hours: 18.5,
        active_volunteers: 4,
        verified_organizations: 2,
        published_opportunities: 6,
        by_cause: [
          { cause: 'environment', published_opportunities: 4, confirmed_hours: 12.5 },
          { cause: 'education', published_opportunities: 2, confirmed_hours: 6 },
        ],
        by_city: [
          { city: 'Bogotá', is_remote: false, published_opportunities: 5, confirmed_hours: 16.5 },
          { city: null, is_remote: true, published_opportunities: 1, confirmed_hours: 2 },
        ],
      },
      error: null,
    })

    const summary = await getImpactSummary(client)

    expect(getCalledWith()).toBe('impact_summary')
    expect(summary).toEqual({
      confirmedHours: 18.5,
      activeVolunteers: 4,
      verifiedOrganizations: 2,
      publishedOpportunities: 6,
      byCause: [
        { cause: 'environment', publishedOpportunities: 4, confirmedHours: 12.5 },
        { cause: 'education', publishedOpportunities: 2, confirmedHours: 6 },
      ],
      byCity: [
        { city: 'Bogotá', isRemote: false, publishedOpportunities: 5, confirmedHours: 16.5 },
        { city: null, isRemote: true, publishedOpportunities: 1, confirmedHours: 2 },
      ],
    })
  })

  test('handles zeroed aggregates and empty breakdowns cleanly', async () => {
    const { client } = fakeRpcClient({
      data: {
        confirmed_hours: 0,
        active_volunteers: 0,
        verified_organizations: 0,
        published_opportunities: 0,
        by_cause: [],
        by_city: [],
      },
      error: null,
    })

    const summary = await getImpactSummary(client)

    expect(summary).toEqual({
      confirmedHours: 0,
      activeVolunteers: 0,
      verifiedOrganizations: 0,
      publishedOpportunities: 0,
      byCause: [],
      byCity: [],
    })
  })

  test('throws when the RPC returns an error or invalid payload', async () => {
    const failed = fakeRpcClient({ data: null, error: { code: '500', message: 'boom' } })
    await expect(getImpactSummary(failed.client)).rejects.toThrow('impact_summary')

    const malformed = fakeRpcClient({ data: { confirmed_hours: 'not-a-number' }, error: null })
    await expect(getImpactSummary(malformed.client)).rejects.toThrow()
  })
})

describe('loadImpactSummary', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('throws at runtime instead of showing zeros as real figures', async () => {
    const { client } = fakeRpcClient({ data: null, error: { code: '503' } })
    await expect(loadImpactSummary(client)).rejects.toThrow('impact_summary failed: 503')
  })

  test('falls back to EMPTY_IMPACT_SUMMARY when the client factory throws (e.g. CI build without env)', async () => {
    vi.stubEnv('NEXT_PHASE', 'phase-production-build')
    const summary = await loadImpactSummary(() => {
      throw new Error('AMPLIFY_BACKEND_URL missing')
    })

    expect(summary).toEqual(EMPTY_IMPACT_SUMMARY)
  })
})
