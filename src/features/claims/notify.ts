import 'server-only'

import { asLocale } from '@/features/applications/notify'
import type { BackendClient } from '@/lib/backend/browser'
import { type EmailMessage, sendClaimEmail } from '@/lib/email'
import { parseServerEnv } from '@/lib/env'

/** Emails everyone whose claim this decision settled. Never throws: the decision is already saved. */
export async function notifyClaimDecision(
  claimId: string,
  deps: { db?: BackendClient; send?: (msg: EmailMessage) => Promise<void> } = {},
): Promise<void> {
  try {
    const db = deps.db ?? (await import('@/lib/backend/admin')).adminBackend()
    const { data, error } = await db.rpc('claim_decision_recipients', { p_claim_id: claimId })
    if (error) throw new Error(error.message)
    const origin = parseServerEnv(process.env).SITE_URL.replace(/\/$/, '')
    for (const r of data) {
      if (r.status === 'pending') continue
      const locale = asLocale(r.locale)
      const path =
        r.status === 'approved' && r.kind === 'manage'
          ? 'organizacion'
          : `organizaciones/${r.organization_id}/administrar`
      const result = await sendClaimEmail(
        {
          kind: r.status,
          claimId: r.claim_id,
          cycle: r.decided_at,
          to: r.email,
          locale,
          vars: {
            claimKind: r.kind,
            orgName: r.org_name,
            reason: r.reason,
            url: `${origin}/${locale}/${path}`,
          },
        },
        { ...deps, db },
      )
      if (result === 'failed') console.error('[email] claim email failed', r.claim_id)
    }
  } catch (e) {
    console.error('[email] claim notify failed', e)
  }
}
