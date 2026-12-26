import { parseSearchParams } from '@/features/search/filters'
import { searchOpportunities, type SearchResult } from '@/features/search/search-opportunities'
import type { BackendClient } from '@/lib/backend/browser'
import { CAUSES, type Cause } from '@/lib/causes'

/** The whole country, the home's search and the one its "see all" links open. */
const COUNTRY_QUERY = 'country=CO'
export const causeSearchHref = (cause: Cause) => `/buscar?cause=${cause}&${COUNTRY_QUERY}`

const ROWS_SHOWN = 6

export type CauseRows = Record<Cause, { total: number; rows: SearchResult[] }>

/**
 * Real opportunities of the whole country by cause, dated ones first; samples are left out. Null
 * when they could not be loaded, which is not the same as a cause with none.
 */
export async function getLandingData(
  clientOrFactory: BackendClient | (() => BackendClient),
): Promise<CauseRows | null> {
  try {
    const client = typeof clientOrFactory === 'function' ? clientOrFactory() : clientOrFactory
    // shortcut: one search returns at most 100 rows, real ones first; search per cause past that.
    const found = await searchOpportunities(
      client,
      parseSearchParams(new URLSearchParams(COUNTRY_QUERY)),
    )
    const real = found.filter((r) => !r.is_sample)
    return Object.fromEntries(
      CAUSES.map((cause) => {
        const rows = real.filter((r) => r.cause === cause)
        return [cause, { total: rows.length, rows: rows.slice(0, ROWS_SHOWN) }]
      }),
    ) as CauseRows
  } catch {
    return null
  }
}

/** The cause the home opens with: the one with the most real opportunities. */
export function busiestCause(data: CauseRows | null): Cause {
  return CAUSES.reduce((best, c) => ((data?.[c].total ?? 0) > (data?.[best].total ?? 0) ? c : best))
}
