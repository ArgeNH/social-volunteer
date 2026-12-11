import 'server-only'

import { routing, type Locale } from '@/i18n/routing'
import { adminBackend } from '@/lib/backend/admin'
import { type EmailKind, sendApplicationEmail } from '@/lib/email'
import { parseServerEnv } from '@/lib/env'

export const asLocale = (l: string): Locale =>
  routing.locales.find((x) => x === l) ?? routing.defaultLocale

/** Sends the given emails for an application. Never throws and never changes the caller's result. */
export async function notifyApplication(applicationId: string, kinds: EmailKind[]): Promise<void> {
  try {
    const { data, error } = await adminBackend().rpc('application_recipients', {
      p_application_id: applicationId,
    })
    const r = data?.[0]
    if (error || !r) throw new Error(error?.message ?? 'no recipients')
    const origin = parseServerEnv(process.env).SITE_URL.replace(/\/$/, '')
    for (const kind of kinds) {
      const received = kind === 'received'
      const locale = asLocale(received ? r.owner_locale : r.volunteer_locale)
      const path = received ? 'organizacion' : `voluntariados/${r.opportunity_id}`
      await sendApplicationEmail({
        kind,
        applicationId,
        // received: one per UTC day, so cancel and re-apply cannot spam the org.
        cycle: received ? `${r.applied_at.slice(0, 10)}T00:00:00.000Z` : r.applied_at,
        to: received ? r.owner_email : r.volunteer_email,
        locale,
        vars: {
          opportunityTitle: r.opportunity_title,
          orgName: r.org_name,
          startsAt: r.starts_at,
          volunteerName: r.volunteer_name,
          url: `${origin}/${locale}/${path}`,
        },
      })
    }
  } catch (e) {
    console.error('[email] notify failed', e)
  }
}
