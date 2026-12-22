import 'server-only'

import { asLocale } from './notify'

import type { BackendClient } from '@/lib/backend/browser'
import { type EmailMessage, sendChangeEmail } from '@/lib/email'
import { parseServerEnv } from '@/lib/env'

// shortcut: the action waits for every email, ten at a time; move to a queue if one opportunity
// ever has hundreds of people.
const BATCH = 10

/**
 * Emails everyone whose application this opportunity cancelled or moved and who has not been told
 * yet: one email per person, with all their dates. Never throws: the change is already saved.
 */
export async function notifyChanges(
  opportunityId: string,
  deps: { db?: BackendClient; send?: (msg: EmailMessage) => Promise<void> } = {},
): Promise<void> {
  try {
    const db = deps.db ?? (await import('@/lib/backend/admin')).adminBackend()
    const { data, error } = await db.rpc('change_notices', { p_opportunity_id: opportunityId })
    if (error) throw new Error(error.message)
    const origin = parseServerEnv(process.env).SITE_URL.replace(/\/$/, '')
    const people = [...Map.groupBy(data, (r) => `${r.kind} ${r.cycle} ${r.email}`).values()]
    const notify = async (rows: typeof data) => {
      const r = rows[0]
      if (!r) return
      const locale = asLocale(r.locale)
      const result = await sendChangeEmail(
        {
          kind: r.kind === 'moved' ? 'moved' : 'cancelled',
          applicationId: r.application_id,
          cycle: r.cycle,
          to: r.email,
          locale,
          vars: {
            volunteerName: r.volunteer_name,
            opportunityTitle: r.opportunity_title,
            orgName: r.org_name,
            byModeration: r.withdrawn_by === 'moderation',
            dates: rows.map((d) => ({
              startsAt: d.starts_at,
              endsAt: d.ends_at,
              previousStartsAt: d.previous_starts_at,
              previousEndsAt: d.previous_ends_at,
            })),
            url: `${origin}/${locale}/mis-postulaciones`,
          },
        },
        { ...deps, db },
      )
      if (result === 'failed') console.error('[email] change email failed', r.application_id)
    }
    for (let i = 0; i < people.length; i += BATCH)
      await Promise.all(people.slice(i, i + BATCH).map(notify))
  } catch (e) {
    console.error('[email] change notify failed', e)
  }
}
