import 'server-only'

import { asLocale } from '@/features/applications/notify'
import type { BackendClient } from '@/lib/backend/browser'
import type { Enums } from '@/lib/backend/types'
import { type EmailMessage, sendReviewRequestEmail } from '@/lib/email'
import type { ReviewTopic } from '@/lib/email-templates'
import { getSiteUrl } from '@/lib/env'

const PATH: Record<ReviewTopic, string> = {
  organization: '/admin',
  manage: '/admin?tab=solicitudes',
  remove: '/admin?tab=solicitudes',
  opportunity: '/admin?tab=reportes',
  review: '/admin?tab=reportes',
}

/** Emails every admin that something awaits them, once each. Never throws: it is already saved. */
export async function notifyAdmins(
  subject: 'organization' | 'claim' | Enums<'report_target'>,
  id: string,
  deps: { db?: BackendClient; send?: (msg: EmailMessage) => Promise<void> } = {},
): Promise<void> {
  try {
    const db = deps.db ?? (await import('@/lib/backend/admin')).adminBackend()
    const { data, error } = await db.rpc('review_request_recipients', {
      p_subject: subject,
      p_id: id,
    })
    if (error) throw new Error(error.message)
    for (const r of data) {
      const locale = asLocale(r.locale)
      const topic = r.topic as ReviewTopic
      const result = await sendReviewRequestEmail(
        {
          subject:
            subject === 'organization'
              ? { organization_id: id }
              : subject === 'claim'
                ? { claim_id: id }
                : { report_target_id: id },
          topic,
          cycle: r.cycle,
          to: r.email,
          locale,
          vars: { name: r.name, url: `${getSiteUrl()}/${locale}${PATH[topic]}` },
        },
        { ...deps, db },
      )
      if (result === 'failed') console.error('[email] admin email failed', subject, id)
    }
  } catch (e) {
    console.error('[email] admin notify failed', e)
  }
}
