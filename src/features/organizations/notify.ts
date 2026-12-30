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
  reason: string | null
}

/** Emails the organization's administrator its decision. Never throws: it is already saved. */
export function notifyOrganizationDecision(
  organizationId: string,
  deps: SendDeps = {},
): Promise<void> {
  return notifyAdministrator(organizationId, deps, async (db) => {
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
  return notifyAdministrator(organizationId, deps, async (db) => {
    const { data, error } = await db.rpc('organization_received_recipient', {
      p_org_id: organizationId,
    })
    if (error) throw new Error(error.message)
    return data.map((r) => ({ ...r, kind: 'organization_received', reason: null }))
  })
}

async function notifyAdministrator(
  organizationId: string,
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
          organizationId,
          cycle: r.cycle,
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
