import { z } from 'zod'

import { organizationSchema } from '@/features/organizations/schema'

export const claimSchema = z.object({
  role_title: z.string().trim().min(2).max(80),
  legal_id: organizationSchema.shape.legal_id,
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  message: z.string().trim().max(1000),
})

/** Set by the database when another claim of the same organization was approved. */
export const OTHER_APPROVED = 'other_approved'

/** Messages raised by the claim functions, checked as substrings: the gateway may wrap them. */
export const CLAIM_ERRORS = [
  'has_organization',
  'not_claimable',
  'already_pending',
  'not_pending',
] as const

export const claimErrorKey = (e: { message?: string }) =>
  CLAIM_ERRORS.find((k) => e.message?.includes(k)) ?? 'unknown'

/**
 * Whether an email belongs to the site's domain, or to one above or below it. Only a hint for the
 * admin: anyone can type an address they do not own.
 */
export function emailMatchesSite(email: string, website: string | null): boolean {
  const domain = email.split('@').at(-1)?.toLowerCase()
  if (!domain || !website || !URL.canParse(website)) return false
  const host = new URL(website).hostname.replace(/^www\./, '')
  return host === domain || host.endsWith(`.${domain}`) || domain.endsWith(`.${host}`)
}
