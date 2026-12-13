import type { MetadataRoute } from 'next'

import { buildRobots } from '@/lib/seo-discovery'

export default function robots(): MetadataRoute.Robots {
  return buildRobots()
}
