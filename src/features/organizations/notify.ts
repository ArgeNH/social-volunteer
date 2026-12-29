import 'server-only'

import { asLocale } from '@/features/applications/notify'
import { type SendDeps, sendOrganizationEmail } from '@/lib/email'
import { getSiteUrl } from '@/lib/env'

/** Emails the organization's administrator its decision. Never throws: it is already saved. */
export async function notifyOrganizationDecision(
  organizationId: string,
  deps: SendDeps = {},
): Promise<void> {
  try {
    const db = deps.db ?? (await import('@/lib/backend/admin')).adminBackend()
    const { data, error } = await db.rpc('organization_decision_recipient', {
      p_org_id: organizationId,
    })
    if (error) throw new Error(error.message)
    for (const r of data) {
      const locale = asLocale(r.locale)
      const result = await sendOrganizationEmail(
        {
          kind: r.status === 'verified' ? 'approved' : 'rejected',
          organizationId,
          cycle: r.decided_at,
          to: r.email,
          locale,
          vars: {
            orgName: r.org_name,
            reason: r.reason,
            url: `${getSiteUrl()}/${locale}/organizacion`,
          },
        },
        { ...deps, db },
      )
      if (result === 'failed') console.error('[email] organization email failed', organizationId)
    }
  } catch (e) {
    console.error('[email] organization notify failed', e)
  }
}

/** Tells whoever registered an organization, or sent it again, that it is under review. Never throws. */
export async function notifyOrganizationReceived(
  organizationId: string,
  deps: SendDeps = {},
): Promise<void> {
  try {
    const db = deps.db ?? (await import('@/lib/backend/admin')).adminBackend()
    const { data, error } = await db.rpc('organization_received_recipient', {
      p_org_id: organizationId,
    })
    if (error) throw new Error(error.message)
    for (const r of data) {
      const locale = asLocale(r.locale)
      const result = await sendOrganizationEmail(
        {
          kind: 'organization_received',
          organizationId,
          cycle: r.cycle,
          to: r.email,
          locale,
          vars: {
            orgName: r.org_name,
            reason: null,
            url: `${getSiteUrl()}/${locale}/organizacion`,
          },
        },
        { ...deps, db },
      )
      if (result === 'failed') console.error('[email] organization email failed', organizationId)
    }
  } catch (e) {
    console.error('[email] organization notify failed', e)
  }
}
