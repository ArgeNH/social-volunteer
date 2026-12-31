import 'server-only'

import { asLocale } from './notify'

import type { BackendClient } from '@/lib/backend/browser'
import { type SendDeps, type sendApplicationEmail, sendOrganizationEmail } from '@/lib/email'
import { getSiteUrl, parseServerEnv } from '@/lib/env'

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

/** Reminds each owner, once per date, of the hours still to confirm on a date that ended. */
export async function runHoursReminders(
  deps: SendDeps & { db: BackendClient },
): Promise<{ sent: number; failed: number }> {
  const { data, error } = await deps.db.rpc('due_hours_reminders')
  if (error) throw new Error(error.message)
  let sent = 0
  let failed = 0
  for (const r of data) {
    const locale = asLocale(r.locale)
    const result = await sendOrganizationEmail(
      {
        kind: 'hours_to_confirm',
        subject: { session_id: r.session_id },
        cycle: r.cycle,
        to: r.email,
        locale,
        vars: {
          orgName: r.org_name,
          opportunityTitle: r.opportunity_title,
          session: { startsAt: r.starts_at, volunteers: r.volunteers },
          reason: null,
          url: `${getSiteUrl()}/${locale}/organizacion?tab=horas`,
        },
      },
      deps,
    )
    if (result === 'sent') sent++
    else if (result === 'failed') failed++
  }
  return { sent, failed }
}
