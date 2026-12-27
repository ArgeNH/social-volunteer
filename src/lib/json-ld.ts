import type { Locale } from '@/i18n/routing'
import { BRAND } from '@/lib/brand'
import { getSiteUrl } from '@/lib/env'
import { localizedUrl, normalizeOrigin } from '@/lib/seo'

const SCHEMA_CONTEXT = 'https://schema.org'

export type JsonLdDocument = Record<string, unknown>

export function serializeJsonLd(data: JsonLdDocument): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export interface OrganizationJsonLdInput {
  description?: string
  siteUrl?: string
}

export function buildOrganizationJsonLd({
  description,
  siteUrl = getSiteUrl(),
}: OrganizationJsonLdInput = {}): JsonLdDocument {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Organization',
    name: BRAND,
    url: normalizeOrigin(siteUrl),
    ...(description ? { description } : {}),
  }
}

export interface WebSiteJsonLdInput {
  locale: Locale
  description?: string
  siteUrl?: string
}

export function buildWebSiteJsonLd({
  locale,
  description,
  siteUrl = getSiteUrl(),
}: WebSiteJsonLdInput): JsonLdDocument {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'WebSite',
    name: BRAND,
    url: localizedUrl(locale, '', siteUrl),
    inLanguage: locale,
    ...(description ? { description } : {}),
  }
}

export interface BreadcrumbItem {
  name: string
  url: string
}

export function buildBreadcrumbJsonLd(items: readonly BreadcrumbItem[]): JsonLdDocument {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

export interface EventSessionInput {
  starts_at: string
  ends_at: string
}

export interface EventOpportunityInput {
  id: string
  title: string
  description: string
  is_sample: boolean
  is_remote: boolean
  address: string | null
  city: string | null
  region: string | null
  country: string | null
  lat: number | null
  lng: number | null
  source_url: string | null
  cost: string | null
  organization: {
    name: string
    website: string | null
  }
  sessions: readonly EventSessionInput[]
}

export interface EventJsonLdInput {
  locale: Locale
  opportunity: EventOpportunityInput
  siteUrl?: string
  now?: number
}

function toIso8601(value: string): string {
  return new Date(value).toISOString()
}

function buildPlaceLocation(opportunity: EventOpportunityInput): JsonLdDocument {
  const address: JsonLdDocument = {
    '@type': 'PostalAddress',
    ...(opportunity.address ? { streetAddress: opportunity.address } : {}),
    ...(opportunity.city ? { addressLocality: opportunity.city } : {}),
    ...(opportunity.region ? { addressRegion: opportunity.region } : {}),
    ...(opportunity.country ? { addressCountry: opportunity.country } : {}),
  }
  const hasAddress = Object.keys(address).length > 1
  const name =
    [opportunity.address, opportunity.city].filter(Boolean).join(', ') || opportunity.title

  return {
    '@type': 'Place',
    name,
    ...(hasAddress ? { address } : {}),
    ...(opportunity.lat !== null && opportunity.lng !== null
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: opportunity.lat,
            longitude: opportunity.lng,
          },
        }
      : {}),
  }
}

export function buildEventJsonLd({
  locale,
  opportunity,
  siteUrl = getSiteUrl(),
  now = Date.now(),
}: EventJsonLdInput): JsonLdDocument | null {
  if (opportunity.is_sample || opportunity.sessions.length === 0) return null

  const sorted = [...opportunity.sessions].sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  )
  const primary = sorted.find((s) => Date.parse(s.starts_at) > now) ?? sorted[sorted.length - 1]
  if (!primary) return null
  const canonicalUrl = localizedUrl(locale, `/voluntariados/${opportunity.id}`, siteUrl)
  const location = opportunity.is_remote
    ? {
        '@type': 'VirtualLocation',
        url: opportunity.source_url ?? canonicalUrl,
      }
    : buildPlaceLocation(opportunity)
  const eventAttendanceMode = opportunity.is_remote
    ? 'https://schema.org/OnlineEventAttendanceMode'
    : 'https://schema.org/OfflineEventAttendanceMode'
  const eventStatus = 'https://schema.org/EventScheduled'
  // A Public Call may charge (its cost is free text), so it never claims to be free. A known cost
  // stays after the organization starts receiving applications here.
  const free =
    opportunity.source_url === null && opportunity.cost === null
      ? { isAccessibleForFree: true }
      : {}
  const additionalSessions = sorted.filter((s) => s !== primary)

  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Event',
    name: opportunity.title,
    description: opportunity.description,
    url: canonicalUrl,
    inLanguage: locale,
    startDate: toIso8601(primary.starts_at),
    endDate: toIso8601(primary.ends_at),
    eventStatus,
    eventAttendanceMode,
    ...free,
    location,
    organizer: {
      '@type': 'Organization',
      name: opportunity.organization.name,
      ...(opportunity.organization.website ? { url: opportunity.organization.website } : {}),
    },
    ...(additionalSessions.length > 0
      ? {
          subEvent: additionalSessions.map((session) => ({
            '@type': 'Event',
            name: opportunity.title,
            startDate: toIso8601(session.starts_at),
            endDate: toIso8601(session.ends_at),
            eventStatus,
            eventAttendanceMode,
            ...free,
            location,
          })),
        }
      : {}),
  }
}
