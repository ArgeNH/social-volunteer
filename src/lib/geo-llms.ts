import type { BackendClient } from '@/lib/backend/browser'
import { BRAND } from '@/lib/brand'
import { getSiteUrl } from '@/lib/env'
import { orgBadge, type OrgBadgeInput } from '@/lib/org-badge'
import { isSeveralCities, isUndated } from '@/lib/public-call'
import { localizedUrl, normalizeOrigin } from '@/lib/seo'

export interface LlmsSession {
  starts_at: string
  ends_at: string
}

export interface LlmsOpportunity {
  id: string
  title: string
  description: string
  cause: string
  is_remote: boolean
  address: string | null
  city: string | null
  lat: number | null
  region: string | null
  country: string | null
  recurrence_text: string | null
  source_url: string | null
  is_sample: boolean
  created_at: string
  organization: OrgBadgeInput & {
    name: string
    website: string | null
  }
  sessions: LlmsSession[]
}

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function formatLocationShort(opp: LlmsOpportunity): string {
  if (opp.is_remote) return 'Remote'
  const city = isSeveralCities(opp) ? 'Several cities' : opp.city
  const parts = [city, opp.region, opp.country].filter((p): p is string => Boolean(p?.trim()))
  return parts.length > 0 ? parts.join(', ') : 'In-person'
}

function formatLocationFull(opp: LlmsOpportunity): string {
  if (opp.is_remote) return 'Remote'
  const city = isSeveralCities(opp) ? 'Several cities' : opp.city
  const parts = [opp.address, city, opp.region, opp.country].filter((p): p is string =>
    Boolean(p?.trim()),
  )
  return parts.length > 0 ? `In-person — ${parts.join(', ')}` : 'In-person'
}

function formatSchedule(opp: LlmsOpportunity, now: number): string {
  const sorted = [...opp.sessions].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
  const upcoming = sorted.filter((s) => Date.parse(s.starts_at) >= now)
  const parts: string[] = []

  const next = upcoming[0]
  const latest = sorted[sorted.length - 1]
  if (next) {
    const extra = upcoming.length > 1 ? ` (${String(upcoming.length)} upcoming sessions)` : ''
    parts.push(`Next session ${next.starts_at} to ${next.ends_at}${extra}`)
  } else if (latest) {
    parts.push(`Latest session ${latest.starts_at} to ${latest.ends_at}`)
  }

  if (opp.recurrence_text?.trim()) {
    parts.push(collapseWhitespace(opp.recurrence_text))
  }

  if (parts.length > 0) return parts.join('; ')
  return isUndated(opp) ? 'No date published by the source' : 'Schedule to be confirmed'
}

export function buildLlmsTxt(siteUrl: string, opportunities: LlmsOpportunity[]): string {
  const origin = normalizeOrigin(siteUrl)
  const active = opportunities.filter((opp) => !opp.is_sample)

  const lines: string[] = [
    `# ${BRAND}`,
    '',
    `> ${BRAND} (Cerca) is a bilingual (Spanish/English) local volunteering platform connecting volunteers with organizations and civic initiatives in Colombia. Organizations marked as verified have an administrator approved by ${BRAND}; the rest are listed from their own public calls.`,
    '',
    '## Public Pages',
    '',
    `- [Inicio (ES)](${localizedUrl('es', '', origin)}): Spanish landing page for volunteers.`,
    `- [Home (EN)](${localizedUrl('en', '', origin)}): English landing page for volunteers.`,
    `- [Buscar voluntariados (ES)](${localizedUrl('es', '/buscar', origin)}): Public search catalog of active Opportunities in Spanish.`,
    `- [Search Opportunities (EN)](${localizedUrl('en', '/buscar', origin)}): Public search catalog of active Opportunities in English.`,
    `- [Para organizaciones (ES)](${localizedUrl('es', '/para-organizaciones', origin)}): Information for organizations publishing Opportunities in Spanish.`,
    `- [For organizations (EN)](${localizedUrl('en', '/para-organizaciones', origin)}): Information for organizations publishing Opportunities in English.`,
    `- [Privacidad (ES)](${localizedUrl('es', '/privacidad', origin)}): Privacy policy in Spanish.`,
    `- [Privacy (EN)](${localizedUrl('en', '/privacidad', origin)}): Privacy policy in English.`,
    `- [Créditos (ES)](${localizedUrl('es', '/creditos', origin)}): Credits in Spanish.`,
    `- [Credits (EN)](${localizedUrl('en', '/creditos', origin)}): Credits in English.`,
    `- [Full Opportunities Catalog (Markdown)](${origin}/llms-full.txt): Single-request Markdown summaries of all active Opportunities.`,
  ]

  if (active.length > 0) {
    lines.push('', '## Active Opportunities', '')
    for (const opp of active) {
      const esUrl = localizedUrl('es', `/voluntariados/${opp.id}`, origin)
      const enUrl = localizedUrl('en', `/voluntariados/${opp.id}`, origin)
      const kind = opp.source_url ? 'Public Call' : 'Opportunity'
      const location = formatLocationShort(opp)
      const title = collapseWhitespace(opp.title)
      const org = collapseWhitespace(opp.organization.name)
      const badge = orgBadge(opp.organization)
      const orgNote = badge
        ? ` (${badge === 'verified' ? 'verified' : `no administrator on ${BRAND}`})`
        : ''
      lines.push(
        `- [${title}](${esUrl}) ([EN](${enUrl})): ${org}${orgNote} · ${location} · ${kind}`,
      )
    }
  }

  return `${lines.join('\n')}\n`
}

export function buildLlmsFullTxt(
  siteUrl: string,
  opportunities: LlmsOpportunity[],
  now = Date.now(),
): string {
  const origin = normalizeOrigin(siteUrl)
  const active = opportunities.filter((opp) => !opp.is_sample)

  const lines: string[] = [
    `# ${BRAND} — Active Opportunities`,
    '',
    `> Concise Markdown catalog of active volunteering Opportunities and Public Calls published on ${BRAND} (${origin}/llms.txt).`,
  ]

  if (active.length === 0) {
    lines.push('', 'No active Opportunities are currently listed.')
    return `${lines.join('\n')}\n`
  }

  for (const opp of active) {
    const esUrl = localizedUrl('es', `/voluntariados/${opp.id}`, origin)
    const enUrl = localizedUrl('en', `/voluntariados/${opp.id}`, origin)
    const orgName = collapseWhitespace(opp.organization.name)
    const orgText = opp.organization.website ? `${orgName} (${opp.organization.website})` : orgName
    const description = collapseWhitespace(opp.description)

    lines.push('', `## ${collapseWhitespace(opp.title)}`, '')
    lines.push(`- Organization: ${orgText}`)
    const badge = orgBadge(opp.organization)
    if (badge === 'verified') lines.push('- Organization status: Verified')
    if (badge === 'unclaimed') {
      lines.push(
        `- Organization status: No administrator on ${BRAND} (details transcribed from its public call)`,
      )
    }
    if (opp.source_url) {
      lines.push(`- Type: Public Call (external application: ${opp.source_url})`)
    }
    lines.push(`- Cause: ${opp.cause}`)
    lines.push(`- Modality & Location: ${formatLocationFull(opp)}`)
    lines.push(`- Schedule: ${formatSchedule(opp, now)}`)
    lines.push(`- Canonical URL (ES): ${esUrl}`)
    lines.push(`- Canonical URL (EN): ${enUrl}`)
    if (description) {
      lines.push('', description)
    }
  }

  return `${lines.join('\n')}\n`
}

const LLMS_OPPORTUNITY_SELECT =
  'id, title, description, cause, is_remote, address, city, region, country, lat, recurrence_text, source_url, is_sample, created_at, organization:organizations!inner(name, website, status, owner_user_id, is_sample), sessions:opportunity_sessions(starts_at, ends_at)'

export async function loadLlmsOpportunities(client: BackendClient): Promise<LlmsOpportunity[]> {
  const { data, error } = await client
    .from('opportunities')
    .select(LLMS_OPPORTUNITY_SELECT)
    .eq('status', 'published')
    .eq('is_sample', false)
    .order('created_at', { ascending: false })
  if (error) throw new Error(`llms opportunities failed: ${error.code}`)
  return data.filter((row) => !row.is_sample)
}

export async function createLlmsRouteResponse(
  getClient: () => BackendClient,
  builder: (siteUrl: string, opportunities: LlmsOpportunity[]) => string,
  siteUrl = getSiteUrl(),
): Promise<Response> {
  let opportunities: LlmsOpportunity[] = []
  try {
    opportunities = await loadLlmsOpportunities(getClient())
  } catch {
    opportunities = []
  }

  return new Response(builder(siteUrl, opportunities), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
}
