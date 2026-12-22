import { z } from 'zod'

import type { BackendClient } from '@/lib/backend/browser'
import { CAUSES, type Cause } from '@/lib/causes'

const causeRowSchema = z.object({
  cause: z.enum(CAUSES),
  published_opportunities: z.number().int().nonnegative(),
  confirmed_hours: z.number().nonnegative(),
})

const cityRowSchema = z.object({
  city: z.string().nullable(),
  is_remote: z.boolean(),
  published_opportunities: z.number().int().nonnegative(),
  confirmed_hours: z.number().nonnegative(),
})

const impactSummarySchema = z.object({
  confirmed_hours: z.number().nonnegative(),
  active_volunteers: z.number().int().nonnegative(),
  verified_organizations: z.number().int().nonnegative(),
  published_opportunities: z.number().int().nonnegative(),
  by_cause: z.array(causeRowSchema),
  by_city: z.array(cityRowSchema),
})

export interface ImpactCauseBreakdown {
  cause: Cause
  publishedOpportunities: number
  confirmedHours: number
}

export interface ImpactCityBreakdown {
  city: string | null
  isRemote: boolean
  publishedOpportunities: number
  confirmedHours: number
}

export interface ImpactSummary {
  confirmedHours: number
  activeVolunteers: number
  verifiedOrganizations: number
  publishedOpportunities: number
  byCause: ImpactCauseBreakdown[]
  byCity: ImpactCityBreakdown[]
}

export const EMPTY_IMPACT_SUMMARY: ImpactSummary = {
  confirmedHours: 0,
  activeVolunteers: 0,
  verifiedOrganizations: 0,
  publishedOpportunities: 0,
  byCause: [],
  byCity: [],
}

export async function getImpactSummary(client: BackendClient): Promise<ImpactSummary> {
  const { data, error } = await client.rpc('impact_summary')
  if (error) {
    throw new Error(`impact_summary failed: ${error.code}`)
  }
  const parsed = impactSummarySchema.parse(data)
  return {
    confirmedHours: parsed.confirmed_hours,
    activeVolunteers: parsed.active_volunteers,
    verifiedOrganizations: parsed.verified_organizations,
    publishedOpportunities: parsed.published_opportunities,
    byCause: parsed.by_cause.map((row) => ({
      cause: row.cause,
      publishedOpportunities: row.published_opportunities,
      confirmedHours: row.confirmed_hours,
    })),
    byCity: parsed.by_city.map((row) => ({
      city: row.city,
      isRemote: row.is_remote,
      publishedOpportunities: row.published_opportunities,
      confirmedHours: row.confirmed_hours,
    })),
  }
}

/**
 * Public ISR loader. Only `next build` may fall back to zeros (CI has no backend); at runtime a
 * failure throws, so ISR keeps the last good page instead of publishing false figures.
 */
export async function loadImpactSummary(
  clientOrFactory: BackendClient | (() => BackendClient),
): Promise<ImpactSummary> {
  try {
    const client = typeof clientOrFactory === 'function' ? clientOrFactory() : clientOrFactory
    return await getImpactSummary(client)
  } catch (error) {
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw error
    return EMPTY_IMPACT_SUMMARY
  }
}
