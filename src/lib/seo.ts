import type { Metadata } from 'next'

import { routing, type Locale } from '@/i18n/routing'
import { BRAND } from '@/lib/brand'
import { getSiteUrl } from '@/lib/env'

const OPEN_GRAPH_LOCALE: Record<Locale, string> = {
  es: 'es_CO',
  en: 'en_US',
}

export const NOINDEX_NOFOLLOW_ROBOTS = { index: false, follow: false } as const
export const NOINDEX_FOLLOW_ROBOTS = { index: false, follow: true } as const

function alternateOgLocales(locale: Locale): string[] {
  return routing.locales.filter((l) => l !== locale).map((l) => OPEN_GRAPH_LOCALE[l])
}

function normalizeOrigin(siteUrl: string): string {
  return siteUrl.replace(/\/+$/, '')
}

function normalizePathname(pathname: string): string {
  const trimmed = pathname.replace(/^\/+|\/+$/g, '')
  return trimmed ? `/${trimmed}` : ''
}

export function resolveLocale(value: string): Locale {
  return routing.locales.includes(value as Locale) ? (value as Locale) : routing.defaultLocale
}

export function localizedPath(locale: Locale, pathname = ''): string {
  return `/${locale}${normalizePathname(pathname)}`
}

export function localizedUrl(locale: Locale, pathname = '', siteUrl = getSiteUrl()): string {
  return `${normalizeOrigin(siteUrl)}${localizedPath(locale, pathname)}`
}

export interface AlternateLinks {
  canonical: string
  languages: Record<Locale | 'x-default', string>
}

export function buildAlternates(
  locale: Locale,
  pathname = '',
  siteUrl = getSiteUrl(),
): AlternateLinks {
  const origin = normalizeOrigin(siteUrl)
  const languages = {
    es: localizedUrl('es', pathname, origin),
    en: localizedUrl('en', pathname, origin),
    'x-default': localizedUrl(routing.defaultLocale, pathname, origin),
  }
  return {
    canonical: localizedUrl(locale, pathname, origin),
    languages,
  }
}

export interface RootMetadataInput {
  locale: Locale
  title: string
  description: string
  siteUrl?: string
}

export function buildRootMetadata({
  locale,
  title,
  description,
  siteUrl = getSiteUrl(),
}: RootMetadataInput): Metadata {
  const origin = normalizeOrigin(siteUrl)
  return {
    metadataBase: new URL(origin),
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: BRAND,
      locale: OPEN_GRAPH_LOCALE[locale],
      alternateLocale: alternateOgLocales(locale),
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  }
}

export interface PublicMetadataInput {
  locale: Locale
  pathname: string
  title: string
  description?: string
  type?: 'website' | 'article'
  robots?: Metadata['robots']
  other?: Metadata['other']
  colocatedOgImage?: boolean
  siteUrl?: string
}

export function buildPublicMetadata({
  locale,
  pathname,
  title,
  description,
  type = 'website',
  robots,
  other,
  colocatedOgImage = false,
  siteUrl = getSiteUrl(),
}: PublicMetadataInput): Metadata {
  const alternates = buildAlternates(locale, pathname, siteUrl)
  // Next.js shallow-merges openGraph/twitter in child routes, dropping parent opengraph-image.tsx.
  // Child routes without a colocated opengraph-image.tsx explicitly reference the locale card.
  const defaultOgImageUrl =
    !colocatedOgImage && normalizePathname(pathname) !== ''
      ? localizedUrl(locale, '/opengraph-image', siteUrl)
      : null
  return {
    title,
    ...(description ? { description } : {}),
    alternates,
    openGraph: {
      title,
      ...(description ? { description } : {}),
      url: alternates.canonical,
      siteName: BRAND,
      locale: OPEN_GRAPH_LOCALE[locale],
      alternateLocale: alternateOgLocales(locale),
      type,
      ...(defaultOgImageUrl
        ? {
            images: [{ url: defaultOgImageUrl, width: 1200, height: 630, alt: BRAND }],
          }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      ...(description ? { description } : {}),
      ...(defaultOgImageUrl ? { images: [defaultOgImageUrl] } : {}),
    },
    ...(robots ? { robots } : {}),
    ...(other ? { other } : {}),
  }
}

export interface OpportunityMetadataInput {
  locale: Locale
  id: string
  title: string
  description: string
  isSample: boolean
  siteUrl?: string
}

export function buildOpportunityMetadata({
  locale,
  id,
  title,
  description,
  isSample,
  siteUrl = getSiteUrl(),
}: OpportunityMetadataInput): Metadata {
  return buildPublicMetadata({
    locale,
    pathname: `/voluntariados/${id}`,
    title: `${title} · ${BRAND}`,
    description: description.slice(0, 160),
    type: 'article',
    robots: isSample ? NOINDEX_FOLLOW_ROBOTS : undefined,
    colocatedOgImage: true,
    siteUrl,
  })
}

export function buildPrivateMetadata(title: string): Metadata {
  return {
    title: `${title} · ${BRAND}`,
    robots: NOINDEX_NOFOLLOW_ROBOTS,
  }
}

export type RawSearchParams = Record<string, string | string[] | undefined>

export function hasSearchQueryParams(searchParams: RawSearchParams | undefined): boolean {
  if (!searchParams) return false
  return Object.values(searchParams).some((value) =>
    Array.isArray(value) ? value.length > 0 : value !== undefined,
  )
}

export interface SearchMetadataInput {
  locale: Locale
  title: string
  description: string
  isFiltered: boolean
  siteUrl?: string
}

export function buildSearchMetadata({
  locale,
  title,
  description,
  isFiltered,
  siteUrl = getSiteUrl(),
}: SearchMetadataInput): Metadata {
  return buildPublicMetadata({
    locale,
    pathname: '/buscar',
    title,
    description,
    robots: isFiltered ? NOINDEX_FOLLOW_ROBOTS : undefined,
    siteUrl,
  })
}
