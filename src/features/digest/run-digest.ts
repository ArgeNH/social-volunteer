import 'server-only'

import { createUnsubscribeToken } from './unsubscribe-token'

import { asLocale } from '@/features/applications/notify'
import type { BackendClient } from '@/lib/backend/browser'
import { isDuplicateError } from '@/lib/backend/errors'
import { isoWeekKeyInBogota } from '@/lib/dates'
import type { EmailMessage } from '@/lib/email'
import { renderDigestEmail } from '@/lib/email-templates'
import { getSiteUrl } from '@/lib/env'

export const MAX_DIGEST_ITEMS = 5
export const DIGEST_RADIUS_KM = 25
export const DIGEST_WINDOW_DAYS = 14

export interface DigestRunResult {
  weekKey: string
  sent: number
  skipped: number
  failed: number
}

/**
 * Sends the Weekly Digest to every opted-in volunteer who has not yet received one for the
 * current America/Bogota ISO week and has at least one matching upcoming Opportunity.
 */
export async function runDigest(deps: {
  db: BackendClient
  send: (msg: EmailMessage) => Promise<void>
  jobSecret: string
  now?: Date
  siteUrl?: string
}): Promise<DigestRunResult> {
  const weekKey = isoWeekKeyInBogota(deps.now ?? new Date())
  const origin = (deps.siteUrl ?? getSiteUrl()).replace(/\/+$/, '')

  const { data: subscribers, error: subError } = await deps.db.rpc('due_digest_subscribers', {
    p_week_key: weekKey,
  })
  if (subError) throw new Error(subError.message)

  let sent = 0
  let skipped = 0
  let failed = 0

  for (const sub of subscribers) {
    const { data: opps, error: oppError } = await deps.db.rpc('digest_opportunities_for_user', {
      p_favorite_causes: sub.favorite_causes,
      p_home_lat: sub.home_lat,
      p_home_lng: sub.home_lng,
      p_radius_km: DIGEST_RADIUS_KM,
      p_days: DIGEST_WINDOW_DAYS,
      p_limit: MAX_DIGEST_ITEMS,
    })
    if (oppError) {
      failed++
      continue
    }

    const items = opps.slice(0, MAX_DIGEST_ITEMS)
    // Never send an empty email and never record digest_log when 0 matches exist.
    if (items.length === 0) {
      skipped++
      continue
    }

    const { error: insertError } = await deps.db
      .from('digest_log')
      .insert({ user_id: sub.user_id, week_key: weekKey })
    if (insertError) {
      if (isDuplicateError(insertError)) skipped++
      else failed++
      continue
    }

    const locale = asLocale(sub.locale)
    const token = encodeURIComponent(createUnsubscribeToken(sub.user_id, deps.jobSecret))
    const rendered = renderDigestEmail(locale, {
      volunteerName: sub.display_name,
      exploreUrl: `${origin}/${locale}/buscar`,
      unsubscribeUrl: `${origin}/${locale}/baja-resumen?token=${token}`,
      items: items.map((opp) => ({
        title: opp.title,
        orgName: opp.org_name,
        cause: opp.cause,
        nextSessionAt: opp.next_session_at,
        isRemote: opp.is_remote,
        city: opp.city,
        distanceKm: opp.distance_km,
        url: `${origin}/${locale}/voluntariados/${opp.id}`,
        isPublicCall: Boolean(opp.source_url),
      })),
    })

    try {
      await deps.send({
        to: sub.email,
        ...rendered,
        headers: {
          'List-Unsubscribe': `<${origin}/api/digest/unsubscribe?token=${token}&locale=${locale}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      })
      sent++
    } catch {
      await deps.db.from('digest_log').delete().eq('user_id', sub.user_id).eq('week_key', weekKey)
      failed++
    }
  }

  return { weekKey, sent, skipped, failed }
}
