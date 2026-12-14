import { describe, expect, test } from 'vitest'

import {
  buildAlternates,
  buildOpportunityMetadata,
  buildPrivateMetadata,
  buildPublicMetadata,
  buildRootMetadata,
  buildSearchMetadata,
  hasSearchQueryParams,
} from './seo'

const SITE_URL = 'https://cerca.example'

describe('buildAlternates', () => {
  test('emits self-referencing canonical and reciprocal hreflang with x-default for root and nested paths', () => {
    expect(buildAlternates('es', '', SITE_URL)).toEqual({
      canonical: 'https://cerca.example/es',
      languages: {
        es: 'https://cerca.example/es',
        en: 'https://cerca.example/en',
        'x-default': 'https://cerca.example/es',
      },
    })

    expect(buildAlternates('en', '/buscar/', `${SITE_URL}/`)).toEqual({
      canonical: 'https://cerca.example/en/buscar',
      languages: {
        es: 'https://cerca.example/es/buscar',
        en: 'https://cerca.example/en/buscar',
        'x-default': 'https://cerca.example/es/buscar',
      },
    })
  })
})

describe('buildRootMetadata', () => {
  test('configures metadataBase from SITE_URL with Open Graph defaults and summary_large_image Twitter card', () => {
    const metadata = buildRootMetadata({
      locale: 'es',
      title: 'Una Mano',
      description: 'Una Mano: voluntariado cerca de ti',
      siteUrl: `${SITE_URL}/`,
    })

    expect(metadata.metadataBase).toEqual(new URL('https://cerca.example'))
    expect(metadata.title).toBe('Una Mano')
    expect(metadata.description).toBe('Una Mano: voluntariado cerca de ti')
    expect(metadata.openGraph).toEqual({
      title: 'Una Mano',
      description: 'Una Mano: voluntariado cerca de ti',
      siteName: 'Una Mano',
      locale: 'es_CO',
      alternateLocale: ['en_US'],
      type: 'website',
    })
    expect(metadata.twitter).toEqual({
      card: 'summary_large_image',
      title: 'Una Mano',
      description: 'Una Mano: voluntariado cerca de ti',
    })
  })
})

describe('buildPublicMetadata', () => {
  test('emits canonical, hreflang, Open Graph, Twitter card, and optional extra fields', () => {
    const metadata = buildPublicMetadata({
      locale: 'en',
      pathname: '/para-organizaciones',
      title: 'Una Mano for organizations',
      description: 'Post volunteering near your community.',
      other: { 'page-type': 'software' },
      siteUrl: SITE_URL,
    })

    expect(metadata).toEqual({
      title: 'Una Mano for organizations',
      description: 'Post volunteering near your community.',
      alternates: {
        canonical: 'https://cerca.example/en/para-organizaciones',
        languages: {
          es: 'https://cerca.example/es/para-organizaciones',
          en: 'https://cerca.example/en/para-organizaciones',
          'x-default': 'https://cerca.example/es/para-organizaciones',
        },
      },
      openGraph: {
        title: 'Una Mano for organizations',
        description: 'Post volunteering near your community.',
        url: 'https://cerca.example/en/para-organizaciones',
        siteName: 'Una Mano',
        locale: 'en_US',
        alternateLocale: ['es_CO'],
        type: 'website',
        images: [
          {
            url: 'https://cerca.example/en/opengraph-image',
            width: 1200,
            height: 630,
            alt: 'Una Mano',
          },
        ],
      },
      twitter: {
        card: 'summary_large_image',
        title: 'Una Mano for organizations',
        description: 'Post volunteering near your community.',
        images: ['https://cerca.example/en/opengraph-image'],
      },
      other: { 'page-type': 'software' },
    })
  })
})

describe('buildOpportunityMetadata', () => {
  test('leaves real Opportunities indexable with canonical, hreflang, and 160-char description', () => {
    const longDescription = 'A'.repeat(200)
    const metadata = buildOpportunityMetadata({
      locale: 'es',
      id: 'opp-123',
      title: 'Siembra en los cerros',
      description: longDescription,
      isSample: false,
      siteUrl: SITE_URL,
    })

    expect(metadata.title).toBe('Siembra en los cerros · Una Mano')
    expect(metadata.description).toBe('A'.repeat(160))
    expect(metadata.robots).toBeUndefined()
    expect(metadata.alternates).toEqual({
      canonical: 'https://cerca.example/es/voluntariados/opp-123',
      languages: {
        es: 'https://cerca.example/es/voluntariados/opp-123',
        en: 'https://cerca.example/en/voluntariados/opp-123',
        'x-default': 'https://cerca.example/es/voluntariados/opp-123',
      },
    })
    expect(metadata.openGraph).toMatchObject({
      type: 'article',
      url: 'https://cerca.example/es/voluntariados/opp-123',
      siteName: 'Una Mano',
      locale: 'es_CO',
    })
    expect(metadata.openGraph && 'images' in metadata.openGraph).toBe(false)
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' })
    expect(metadata.twitter && 'images' in metadata.twitter).toBe(false)
  })

  test('marks Sample Opportunities as noindex, follow', () => {
    const metadata = buildOpportunityMetadata({
      locale: 'en',
      id: 'sample-1',
      title: 'Neighborhood cleanup',
      description: 'Sample description.',
      isSample: true,
      siteUrl: SITE_URL,
    })

    expect(metadata.robots).toEqual({ index: false, follow: true })
    expect(metadata.alternates?.canonical).toBe('https://cerca.example/en/voluntariados/sample-1')
  })
})

describe('buildPrivateMetadata', () => {
  test('emits a branded page title and robots noindex, nofollow', () => {
    expect(buildPrivateMetadata('Ingresar')).toEqual({
      title: 'Ingresar · Una Mano',
      robots: { index: false, follow: false },
    })
  })
})

describe('hasSearchQueryParams', () => {
  test('returns false when searchParams is empty or contains only undefined values', () => {
    expect(hasSearchQueryParams(undefined)).toBe(false)
    expect(hasSearchQueryParams({})).toBe(false)
    expect(hasSearchQueryParams({ cause: undefined })).toBe(false)
    expect(hasSearchQueryParams({ cause: [] })).toBe(false)
  })

  test('returns true when any query parameter is present', () => {
    expect(hasSearchQueryParams({ cause: 'animals' })).toBe(true)
    expect(hasSearchQueryParams({ cause: '' })).toBe(true)
    expect(hasSearchQueryParams({ city: ['Bogotá', 'Medellín'] })).toBe(true)
  })
})

describe('buildSearchMetadata', () => {
  test('keeps unfiltered search indexable with self-referencing canonical and hreflang', () => {
    const metadata = buildSearchMetadata({
      locale: 'es',
      title: 'Buscar voluntariados · Una Mano',
      description: 'Encuentra oportunidades cerca de ti.',
      isFiltered: false,
      siteUrl: SITE_URL,
    })

    expect(metadata.robots).toBeUndefined()
    expect(metadata.alternates).toEqual({
      canonical: 'https://cerca.example/es/buscar',
      languages: {
        es: 'https://cerca.example/es/buscar',
        en: 'https://cerca.example/en/buscar',
        'x-default': 'https://cerca.example/es/buscar',
      },
    })
    expect(metadata.openGraph).toMatchObject({
      url: 'https://cerca.example/es/buscar',
      siteName: 'Una Mano',
      locale: 'es_CO',
    })
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' })
  })

  test('canonicalizes filtered search to clean localized route and emits noindex, follow', () => {
    const metadata = buildSearchMetadata({
      locale: 'en',
      title: 'Browse opportunities · Una Mano',
      description: 'Find opportunities near you.',
      isFiltered: true,
      siteUrl: SITE_URL,
    })

    expect(metadata.robots).toEqual({ index: false, follow: true })
    expect(metadata.alternates).toEqual({
      canonical: 'https://cerca.example/en/buscar',
      languages: {
        es: 'https://cerca.example/es/buscar',
        en: 'https://cerca.example/en/buscar',
        'x-default': 'https://cerca.example/es/buscar',
      },
    })
  })
})
