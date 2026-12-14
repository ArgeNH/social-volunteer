import type { MetadataRoute } from 'next'

import { publicBackend } from '@/lib/backend/public-server'
import {
  buildSitemap,
  listSitemapOpportunities,
  type SitemapOpportunity,
} from '@/lib/seo-discovery'

export const revalidate = 900

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let opportunities: SitemapOpportunity[] = []
  try {
    opportunities = await listSitemapOpportunities(publicBackend('es'))
  } catch {
    opportunities = []
  }
  return buildSitemap(opportunities)
}
