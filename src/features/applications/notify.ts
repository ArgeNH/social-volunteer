import 'server-only'

import { routing, type Locale } from '@/i18n/routing'
import { type EmailKind, type SendDeps, sendApplicationEmail } from '@/lib/email'
import { parseServerEnv } from '@/lib/env'

export const asLocale = (l: string): Locale =>
  routing.locales.find((x) => x === l) ?? routing.defaultLocale

const utcDay = (iso: string) => `${iso.slice(0, 10)}T00:00:00.000Z`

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
    // One per UTC day to the owner, so cancel and re-apply cannot spam the org.
    const cycles: Partial<Record<EmailKind, string>> = {
      received: utcDay(r.applied_at),
      volunteer_cancelled: utcDay(new Date().toISOString()),
      application_pending: r.created_at,
    }
    for (const kind of kinds) {
      const toOwner = kind === 'received' || kind === 'volunteer_cancelled'
      const locale = asLocale(toOwner ? r.owner_locale : r.volunteer_locale)
      const path = toOwner
        ? 'organizacion'
        : kind === 'application_pending'
          ? 'mis-postulaciones'
          : `voluntariados/${r.opportunity_id}`
      const result = await sendApplicationEmail(
        {
          kind,
          applicationId,
          cycle: cycles[kind] ?? r.applied_at,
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
