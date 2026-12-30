import 'server-only'

import { asLocale } from '@/features/applications/notify'
import type { BackendClient } from '@/lib/backend/browser'
import { type SendDeps, sendOrganizationEmail } from '@/lib/email'
import type { OrganizationEmailKind } from '@/lib/email-templates'
import { getSiteUrl } from '@/lib/env'

interface Notice {
  kind: OrganizationEmailKind
  cycle: string
  email: string
  locale: string
  org_name: string
  opportunity_title?: string
  reason: string | null
  /** Without the locale; the organization's panel by default. */
  path?: string
}

type Subject = Parameters<typeof sendOrganizationEmail>[0]['subject']

/** Emails the organization's administrator its decision. Never throws: it is already saved. */
export function notifyOrganizationDecision(
  organizationId: string,
  deps: SendDeps = {},
): Promise<void> {
  return notifyAdministrator({ organization_id: organizationId }, deps, async (db) => {
    const { data, error } = await db.rpc('organization_decision_recipient', {
      p_org_id: organizationId,
    })
    if (error) throw new Error(error.message)
    return data.map((r) => ({
      ...r,
      kind: r.status === 'verified' ? 'approved' : 'rejected',
      cycle: r.decided_at,
    }))
  })
}

/** Tells whoever registered it, or sent it again, that it is under review. Never throws either. */
export function notifyOrganizationReceived(
  organizationId: string,
  deps: SendDeps = {},
): Promise<void> {
  return notifyAdministrator({ organization_id: organizationId }, deps, async (db) => {
    const { data, error } = await db.rpc('organization_received_recipient', {
      p_org_id: organizationId,
    })
    if (error) throw new Error(error.message)
    return data.map((r) => ({ ...r, kind: 'organization_received', reason: null }))
  })
}

/** Tells the administrator that moderation hid one of their opportunities. Never throws either. */
export function notifyOpportunityHidden(opportunityId: string, deps: SendDeps = {}): Promise<void> {
  return notifyAdministrator({ opportunity_id: opportunityId }, deps, async (db) => {
    const { data, error } = await db.rpc('opportunity_hidden_recipient', {
      p_opportunity_id: opportunityId,
    })
    if (error) throw new Error(error.message)
    return data.map((r) => ({ ...r, kind: 'opportunity_hidden', reason: null }))
  })
}

/** Tells the administrator that a volunteer left a first review. Never throws either. */
export function notifyReviewCreated(reviewId: string, deps: SendDeps = {}): Promise<void> {
  return notifyAdministrator({ review_id: reviewId }, deps, async (db) => {
    const { data, error } = await db.rpc('review_created_recipient', { p_review_id: reviewId })
    if (error) throw new Error(error.message)
    return data.map((r) => ({
      ...r,
      kind: 'review_created',
      reason: null,
      path: `/organizaciones/${r.organization_id}`,
    }))
  })
}

async function notifyAdministrator(
  subject: Subject,
  deps: SendDeps,
  load: (db: BackendClient) => Promise<Notice[]>,
): Promise<void> {
  try {
    const db = deps.db ?? (await import('@/lib/backend/admin')).adminBackend()
    for (const r of await load(db)) {
      const locale = asLocale(r.locale)
      const result = await sendOrganizationEmail(
        {
          kind: r.kind,
          subject,
          cycle: r.cycle,
          to: r.email,
          locale,
          vars: {
            orgName: r.org_name,
            ...(r.opportunity_title && { opportunityTitle: r.opportunity_title }),
            reason: r.reason,
            url: `${getSiteUrl()}/${locale}${r.path ?? '/organizacion'}`,
          },
        },
        { ...deps, db },
      )
      if (result === 'failed') console.error('[email] organization email failed', subject)
    }
  } catch (e) {
    console.error('[email] organization notify failed', e)
  }
}
