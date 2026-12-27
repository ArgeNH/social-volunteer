import type { MetadataRoute } from 'next'

import { routing } from '@/i18n/routing'
import type { BackendClient } from '@/lib/backend/browser'
import { getSiteUrl } from '@/lib/env'
import { buildAlternates, localizedPath, normalizeOrigin } from '@/lib/seo'

const AI_SEARCH_CRAWLERS = ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'Googlebot']
const AI_TRAINING_CRAWLERS = ['GPTBot', 'ClaudeBot', 'Google-Extended']

const PRIVATE_ROUTE_SEGMENTS = [
  '/ingresar',
  '/registro',
  '/restablecer',
  '/favoritos',
  '/mis-postulaciones',
  '/perfil',
  '/baja-resumen',
  '/admin',
  '/organizacion',
] as const

function disallowedPaths(): string[] {
  return [
    '/api/',
    ...PRIVATE_ROUTE_SEGMENTS.flatMap((segment) =>
      routing.locales.map((locale) => localizedPath(locale, segment)),
    ),
  ]
}

export function buildRobots(siteUrl = getSiteUrl()): MetadataRoute.Robots {
  const origin = normalizeOrigin(siteUrl)
  const disallow = disallowedPaths()
  return {
    rules: [
      {
        userAgent: [...AI_SEARCH_CRAWLERS],
        allow: '/',
        disallow,
      },
      {
        userAgent: [...AI_TRAINING_CRAWLERS],
        disallow: '/',
      },
      {
        userAgent: '*',
        allow: '/',
        disallow,
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  }
}

export interface SitemapOpportunity {
  id: string
  created_at?: string | null
  is_sample: boolean
  source_url?: string | null
}

const PUBLIC_STATIC_ROUTES = [
  '',
  '/para-organizaciones',
  '/buscar',
  '/impacto',
  '/creditos',
  '/privacidad',
] as const

function localizedSitemapEntries(
  pathname: string,
  siteUrl: string,
  lastModified?: string | Date,
): MetadataRoute.Sitemap {
  return routing.locales.map((locale) => {
    const alternates = buildAlternates(locale, pathname, siteUrl)
    return {
      url: alternates.canonical,
      ...(lastModified ? { lastModified } : {}),
      alternates: { languages: alternates.languages },
    }
  })
}

export function buildSitemap(
  opportunities: readonly SitemapOpportunity[],
  siteUrl = getSiteUrl(),
): MetadataRoute.Sitemap {
  const staticEntries = PUBLIC_STATIC_ROUTES.flatMap((pathname) =>
    localizedSitemapEntries(pathname, siteUrl),
  )
  const opportunityEntries = opportunities
    .filter((opportunity) => !opportunity.is_sample)
    .flatMap((opportunity) =>
      localizedSitemapEntries(
        `/voluntariados/${opportunity.id}`,
        siteUrl,
        opportunity.created_at ?? undefined,
      ),
    )
  return [...staticEntries, ...opportunityEntries]
}

export async function listSitemapOpportunities(
  client: BackendClient,
): Promise<SitemapOpportunity[]> {
  const { data, error } = await client
    .from('opportunities')
    .select('id, created_at, is_sample, source_url')
    .eq('status', 'published')
    .eq('is_sample', false)
    .order('created_at', { ascending: false })
  if (error) throw new Error(`sitemap opportunities failed: ${error.code}`)
  return data.filter((opportunity) => !opportunity.is_sample)
}
