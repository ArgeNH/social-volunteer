import 'server-only'

import { asLocale } from './notify'

import type { BackendClient } from '@/lib/backend/browser'
import type { sendApplicationEmail } from '@/lib/email'
import { parseServerEnv } from '@/lib/env'

/** Sends the reminder for every approved session starting within 24 hours. Idempotent through email_log. */
export async function runReminders(deps: {
  db: BackendClient
  send: typeof sendApplicationEmail
}): Promise<{ sent: number; failed: number }> {
  const { data, error } = await deps.db.rpc('due_reminders')
  if (error) throw new Error(error.message)
  const origin = parseServerEnv(process.env).SITE_URL.replace(/\/$/, '')
  let sent = 0
  let failed = 0
  for (const r of data) {
    const locale = asLocale(r.locale)
    const result = await deps.send({
      kind: 'reminder',
      applicationId: r.application_id,
      cycle: r.cycle,
      to: r.email,
      locale,
      vars: {
        opportunityTitle: r.opportunity_title,
        orgName: r.org_name,
        startsAt: r.starts_at,
        volunteerName: r.volunteer_name,
        url: `${origin}/${locale}/voluntariados/${r.opportunity_id}`,
      },
    })
    if (result === 'sent') sent++
    else if (result === 'failed') failed++
  }
  return { sent, failed }
}
