import { describe, expect, test } from 'vitest'

import { buildRobots, buildSitemap, listSitemapOpportunities } from './seo-discovery'

import type { BackendClient } from '@/lib/backend/browser'

const SITE_URL = 'https://cerca.example'

const EXPECTED_DISALLOWED = [
  '/api/',
  '/es/ingresar',
  '/en/ingresar',
  '/es/registro',
  '/en/registro',
  '/es/restablecer',
  '/en/restablecer',
  '/es/favoritos',
  '/en/favoritos',
  '/es/mis-postulaciones',
  '/en/mis-postulaciones',
  '/es/perfil',
  '/en/perfil',
  '/es/baja-resumen',
  '/en/baja-resumen',
  '/es/admin',
  '/en/admin',
  '/es/organizacion',
  '/en/organizacion',
]

describe('buildRobots', () => {
  test('allows AI search crawlers on public paths, blocks training crawlers, disallows private/auth/API routes, and links sitemap', () => {
    const robots = buildRobots(`${SITE_URL}/`)

    expect(robots).toEqual({
      rules: [
        {
          userAgent: ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'Googlebot'],
          allow: '/',
          disallow: EXPECTED_DISALLOWED,
        },
        {
          userAgent: ['GPTBot', 'ClaudeBot', 'Google-Extended'],
          disallow: '/',
        },
        {
          userAgent: '*',
          allow: '/',
          disallow: EXPECTED_DISALLOWED,
        },
      ],
      sitemap: 'https://cerca.example/sitemap.xml',
    })
  })
})

describe('buildSitemap', () => {
  test('emits all static public routes in es and en with reciprocal es, en, and x-default alternates', () => {
    const entries = buildSitemap([], `${SITE_URL}/`)

    expect(entries).toEqual([
      {
        url: 'https://cerca.example/es',
        alternates: {
          languages: {
            es: 'https://cerca.example/es',
            en: 'https://cerca.example/en',
            'x-default': 'https://cerca.example/es',
          },
        },
      },
      {
        url: 'https://cerca.example/en',
        alternates: {
          languages: {
            es: 'https://cerca.example/es',
            en: 'https://cerca.example/en',
            'x-default': 'https://cerca.example/es',
          },
        },
      },
      {
        url: 'https://cerca.example/es/para-organizaciones',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/para-organizaciones',
            en: 'https://cerca.example/en/para-organizaciones',
            'x-default': 'https://cerca.example/es/para-organizaciones',
          },
        },
      },
      {
        url: 'https://cerca.example/en/para-organizaciones',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/para-organizaciones',
            en: 'https://cerca.example/en/para-organizaciones',
            'x-default': 'https://cerca.example/es/para-organizaciones',
          },
        },
      },
      {
        url: 'https://cerca.example/es/buscar',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/buscar',
            en: 'https://cerca.example/en/buscar',
            'x-default': 'https://cerca.example/es/buscar',
          },
        },
      },
      {
        url: 'https://cerca.example/en/buscar',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/buscar',
            en: 'https://cerca.example/en/buscar',
            'x-default': 'https://cerca.example/es/buscar',
          },
        },
      },
      {
        url: 'https://cerca.example/es/impacto',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/impacto',
            en: 'https://cerca.example/en/impacto',
            'x-default': 'https://cerca.example/es/impacto',
          },
        },
      },
      {
        url: 'https://cerca.example/en/impacto',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/impacto',
            en: 'https://cerca.example/en/impacto',
            'x-default': 'https://cerca.example/es/impacto',
          },
        },
      },
      {
        url: 'https://cerca.example/es/creditos',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/creditos',
            en: 'https://cerca.example/en/creditos',
            'x-default': 'https://cerca.example/es/creditos',
          },
        },
      },
      {
        url: 'https://cerca.example/en/creditos',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/creditos',
            en: 'https://cerca.example/en/creditos',
            'x-default': 'https://cerca.example/es/creditos',
          },
        },
      },
      {
        url: 'https://cerca.example/es/privacidad',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/privacidad',
            en: 'https://cerca.example/en/privacidad',
            'x-default': 'https://cerca.example/es/privacidad',
          },
        },
      },
      {
        url: 'https://cerca.example/en/privacidad',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/privacidad',
            en: 'https://cerca.example/en/privacidad',
            'x-default': 'https://cerca.example/es/privacidad',
          },
        },
      },
    ])
  })

  test('includes active non-sample Opportunities and Public Calls in both locales and excludes Sample Opportunities', () => {
    const entries = buildSitemap(
      [
        {
          id: 'opp-direct-1',
          created_at: '2026-11-01T12:00:00.000Z',
          is_sample: false,
          source_url: null,
        },
        {
          id: 'opp-sample-1',
          created_at: '2026-11-02T12:00:00.000Z',
          is_sample: true,
          source_url: null,
        },
        {
          id: 'opp-public-call-1',
          created_at: '2026-11-03T12:00:00.000Z',
          is_sample: false,
          source_url: 'https://org.example/convocatoria',
        },
      ],
      SITE_URL,
    )

    const opportunityEntries = entries.filter((entry) => entry.url.includes('/voluntariados/'))

    expect(opportunityEntries).toEqual([
      {
        url: 'https://cerca.example/es/voluntariados/opp-direct-1',
        lastModified: '2026-11-01T12:00:00.000Z',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/voluntariados/opp-direct-1',
            en: 'https://cerca.example/en/voluntariados/opp-direct-1',
            'x-default': 'https://cerca.example/es/voluntariados/opp-direct-1',
          },
        },
      },
      {
        url: 'https://cerca.example/en/voluntariados/opp-direct-1',
        lastModified: '2026-11-01T12:00:00.000Z',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/voluntariados/opp-direct-1',
            en: 'https://cerca.example/en/voluntariados/opp-direct-1',
            'x-default': 'https://cerca.example/es/voluntariados/opp-direct-1',
          },
        },
      },
      {
        url: 'https://cerca.example/es/voluntariados/opp-public-call-1',
        lastModified: '2026-11-03T12:00:00.000Z',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/voluntariados/opp-public-call-1',
            en: 'https://cerca.example/en/voluntariados/opp-public-call-1',
            'x-default': 'https://cerca.example/es/voluntariados/opp-public-call-1',
          },
        },
      },
      {
        url: 'https://cerca.example/en/voluntariados/opp-public-call-1',
        lastModified: '2026-11-03T12:00:00.000Z',
        alternates: {
          languages: {
            es: 'https://cerca.example/es/voluntariados/opp-public-call-1',
            en: 'https://cerca.example/en/voluntariados/opp-public-call-1',
            'x-default': 'https://cerca.example/es/voluntariados/opp-public-call-1',
          },
        },
      },
    ])
  })
})

function fakeBackendClient(result: { data: unknown; error: { code: string } | null }) {
  const filters: [string, unknown][] = []
  let table = ''
  const chain = {
    select: () => chain,
    eq: (column: string, value: unknown) => {
      filters.push([column, value])
      return chain
    },
    order: () => Promise.resolve(result),
  }
  const client = {
    from: (name: string) => {
      table = name
      return chain
    },
  } as unknown as BackendClient
  return { client, filters, getTable: () => table }
}

describe('listSitemapOpportunities', () => {
  test('queries published non-sample Opportunities including Public Calls and filters out Sample Opportunities', async () => {
    const { client, filters, getTable } = fakeBackendClient({
      data: [
        {
          id: 'opp-1',
          created_at: '2026-11-05T10:00:00.000Z',
          is_sample: false,
          source_url: null,
        },
        {
          id: 'opp-public-call',
          created_at: '2026-11-04T10:00:00.000Z',
          is_sample: false,
          source_url: 'https://external.example/call',
        },
        {
          id: 'opp-sample-leaked',
          created_at: '2026-11-03T10:00:00.000Z',
          is_sample: true,
          source_url: null,
        },
      ],
      error: null,
    })

    const opportunities = await listSitemapOpportunities(client)

    expect(getTable()).toBe('opportunities')
    expect(filters).toEqual([
      ['status', 'published'],
      ['is_sample', false],
    ])
    expect(opportunities).toEqual([
      {
        id: 'opp-1',
        created_at: '2026-11-05T10:00:00.000Z',
        is_sample: false,
        source_url: null,
      },
      {
        id: 'opp-public-call',
        created_at: '2026-11-04T10:00:00.000Z',
        is_sample: false,
        source_url: 'https://external.example/call',
      },
    ])

    const sitemap = buildSitemap(opportunities, SITE_URL)
    expect(sitemap.some((entry) => entry.url.includes('opp-sample-leaked'))).toBe(false)
    expect(
      sitemap.some((entry) => entry.url === 'https://cerca.example/es/voluntariados/opp-1'),
    ).toBe(true)
    expect(
      sitemap.some(
        (entry) => entry.url === 'https://cerca.example/en/voluntariados/opp-public-call',
      ),
    ).toBe(true)
  })

  test('throws when the backend query fails', async () => {
    const { client } = fakeBackendClient({ data: null, error: { code: '500' } })
    await expect(listSitemapOpportunities(client)).rejects.toThrow('500')
  })
})
