import 'server-only'

import { routing, type Locale } from '@/i18n/routing'
import { type EmailKind, type SendDeps, sendApplicationEmail } from '@/lib/email'
import { parseServerEnv } from '@/lib/env'

export const asLocale = (l: string): Locale =>
  routing.locales.find((x) => x === l) ?? routing.defaultLocale

/** Sends the given emails for an application. Never throws and never changes the caller's result. */
export async function notifyApplication(
  applicationId: string,
  kinds: EmailKind[],
  { spotOpened = false, deps = {} }: { spotOpened?: boolean; deps?: SendDeps } = {},
): Promise<void> {
  try {
    const db = deps.db ?? (await import('@/lib/backend/admin')).adminBackend()
    const { data, error } = await db.rpc('application_recipients', {
      p_application_id: applicationId,
    })
    const r = data?.[0]
    if (error || !r) throw new Error(error?.message ?? 'no recipients')
    const origin = parseServerEnv(process.env).SITE_URL.replace(/\/$/, '')
    const opportunity = `voluntariados/${r.opportunity_id}`
    // To the owner: application_recipients says when it is one per attempt and when one per UTC day,
    // so that canceling and applying again neither floods the organization nor misleads it.
    const emails: Record<EmailKind, { toOwner?: true; cycle: string; path: string }> = {
      received: { toOwner: true, cycle: r.received_cycle, path: 'organizacion' },
      volunteer_cancelled: {
        toOwner: true,
        cycle: spotOpened ? r.approved_cancel_cycle : r.pending_cancel_cycle,
        path: 'organizacion',
      },
      application_pending: { cycle: r.created_at, path: 'mis-postulaciones' },
      certificate_available: { cycle: r.created_at, path: 'mis-postulaciones' },
      approved: { cycle: r.applied_at, path: opportunity },
      rejected: { cycle: r.applied_at, path: opportunity },
      reminder: { cycle: r.applied_at, path: opportunity },
    }
    for (const kind of kinds) {
      const { toOwner, cycle, path } = emails[kind]
      const locale = asLocale(toOwner ? r.owner_locale : r.volunteer_locale)
      const result = await sendApplicationEmail(
        {
          kind,
          applicationId,
          cycle,
          to: toOwner ? r.owner_email : r.volunteer_email,
          locale,
          vars: {
            opportunityTitle: r.opportunity_title,
            orgName: r.org_name,
            startsAt: r.starts_at,
            volunteerName: r.volunteer_name,
            spotOpened,
            url: `${origin}/${locale}/${path}`,
          },
        },
        { ...deps, db },
      )
      if (result === 'failed') console.error('[email] application email failed', applicationId)
    }
  } catch (e) {
    console.error('[email] notify failed', e)
  }
}
