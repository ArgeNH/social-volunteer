import { z } from 'zod'

import { organizationSchema } from '@/features/organizations/schema'

const requester = {
  role_title: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  message: z.string().trim().max(1000),
}
/** `manage` asks to represent the organization; `remove`, that it does not appear at all. */
export const claimSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('manage'),
    legal_id: organizationSchema.shape.legal_id,
    ...requester,
  }),
  z.object({ kind: z.literal('remove'), ...requester }),
])

/** Reasons set by the database when approving another claim settled this one, and their message. */
const AUTOMATIC_REASONS = { other_approved: 'otherApproved', org_removed: 'orgRemoved' } as const

/** The key under `claims` of an automatic reason; null when an admin wrote it. */
export const automaticReason = (reason: string | null) =>
  reason !== null && Object.hasOwn(AUTOMATIC_REASONS, reason)
    ? AUTOMATIC_REASONS[reason as keyof typeof AUTOMATIC_REASONS]
    : null

/** Messages raised by the claim functions, checked as substrings: the gateway may wrap them. */
export const CLAIM_ERRORS = [
  'has_organization',
  'not_claimable',
  'already_pending',
  'not_pending',
] as const

export const claimErrorKey = (e: { message?: string }) =>
  CLAIM_ERRORS.find((k) => e.message?.includes(k)) ?? 'unknown'

/** The domain of a website, without `www.`; null when it is not a URL. */
const siteHost = (url: string | null) =>
  url && URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : null

/** The same domain, or one above or below the other: techo.org and colombia.techo.org. */
const related = (a: string, b: string) => a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`)

/** Shared by everyone who has a profile or a form there, so they say nothing about the owner. */
const GENERIC_DOMAINS = [
  'facebook.com',
  'fb.com',
  'instagram.com',
  'x.com',
  'twitter.com',
  'tiktok.com',
  'youtube.com',
  'youtu.be',
  'linkedin.com',
  'threads.net',
  'threads.com',
  'whatsapp.com',
  'wa.me',
  't.me',
  'linktr.ee',
  'bit.ly',
  'google.com',
  'forms.gle',
  'forms.office.com',
  'forms.microsoft.com',
  'forms.cloud.microsoft',
  'typeform.com',
  'jotform.com',
  'surveymonkey.com',
  'tally.so',
  'airtable.com',
]

/** Whether two websites share their domain, ignoring social networks and form builders. */
export function sameSite(a: string | null, b: string | null): boolean {
  const [hostA, hostB] = [siteHost(a), siteHost(b)]
  if (!hostA || !hostB) return false
  const generic = GENERIC_DOMAINS.some((d) => hostA === d || hostA.endsWith(`.${d}`))
  return !generic && related(hostA, hostB)
}

/**
 * Whether an email belongs to the site's domain, or to one above or below it. Only a hint for the
 * admin: anyone can type an address they do not own.
 */
export function emailMatchesSite(email: string, website: string | null): boolean {
  const domain = email.split('@').at(-1)?.toLowerCase()
  const host = siteHost(website)
  if (!domain || !host) return false
  return related(host, domain)
}
