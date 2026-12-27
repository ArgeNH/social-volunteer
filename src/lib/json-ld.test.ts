import { describe, expect, test } from 'vitest'

import {
  buildBreadcrumbJsonLd,
  buildEventJsonLd,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  serializeJsonLd,
  type EventOpportunityInput,
} from './json-ld'

const SITE_URL = 'https://cerca.example'
const NOW = Date.parse('2026-12-15T12:00:00.000Z')

function makeOpportunity(overrides: Partial<EventOpportunityInput> = {}): EventOpportunityInput {
  return {
    id: 'opp-1',
    title: 'Siembra en los cerros',
    description: 'Jornada de siembra comunitaria de árboles nativos.',
    is_sample: false,
    is_remote: false,
    address: 'Carrera 7 #45-10',
    city: 'Bogotá',
    region: 'Cundinamarca',
    country: 'CO',
    lat: 4.6351,
    lng: -74.0652,
    source_url: null,
    cost: null,
    organization: {
      name: 'Fundación Cerros Vivos',
      website: 'https://cerrosvivos.org',
    },
    sessions: [
      {
        starts_at: '2026-12-20T13:00:00+00:00',
        ends_at: '2026-12-20T17:00:00+00:00',
      },
    ],
    ...overrides,
  }
}

describe('serializeJsonLd', () => {
  test('escapes < as \\u003c while remaining valid JSON', () => {
    const payload = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Una Mano </script><script>alert(1)</script>',
      description: '<!-- comment --> & a < b',
    }

    const serialized = serializeJsonLd(payload)

    expect(serialized).not.toContain('<')
    expect(serialized).toContain('\\u003c/script>')
    expect(serialized).toContain('\\u003c!-- comment -->')
    expect(JSON.parse(serialized)).toEqual(payload)
  })
})

describe('buildOrganizationJsonLd', () => {
  test('builds Schema.org Organization using canonical origin and normalized trailing slash', () => {
    expect(
      buildOrganizationJsonLd({
        description: 'Una Mano: voluntariado cerca de ti',
        siteUrl: `${SITE_URL}/`,
      }),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Una Mano',
      url: 'https://cerca.example',
      description: 'Una Mano: voluntariado cerca de ti',
    })
  })
})

describe('buildWebSiteJsonLd', () => {
  test('builds Schema.org WebSite using canonical origin and locale', () => {
    expect(
      buildWebSiteJsonLd({
        locale: 'en',
        description: 'Una Mano: volunteering near you',
        siteUrl: `${SITE_URL}/`,
      }),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Una Mano',
      url: 'https://cerca.example/en',
      inLanguage: 'en',
      description: 'Una Mano: volunteering near you',
    })
  })
})

describe('buildBreadcrumbJsonLd', () => {
  test('emits 1-indexed ListItem entries for the navigation hierarchy', () => {
    expect(
      buildBreadcrumbJsonLd([
        { name: 'Una Mano', url: 'https://cerca.example/es' },
        { name: 'Buscar voluntariados', url: 'https://cerca.example/es/buscar' },
        {
          name: 'Siembra en los cerros',
          url: 'https://cerca.example/es/voluntariados/opp-1',
        },
      ]),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Una Mano',
          item: 'https://cerca.example/es',
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Buscar voluntariados',
          item: 'https://cerca.example/es/buscar',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'Siembra en los cerros',
          item: 'https://cerca.example/es/voluntariados/opp-1',
        },
      ],
    })
  })
})

describe('buildEventJsonLd', () => {
  test('returns null for Sample Opportunities even when dated Sessions exist', () => {
    expect(
      buildEventJsonLd({
        locale: 'es',
        opportunity: makeOpportunity({ is_sample: true }),
        siteUrl: SITE_URL,
        now: NOW,
      }),
    ).toBeNull()
  })

  test('returns null for non-sample Opportunities with zero dated Sessions', () => {
    expect(
      buildEventJsonLd({
        locale: 'es',
        opportunity: makeOpportunity({ sessions: [] }),
        siteUrl: SITE_URL,
        now: NOW,
      }),
    ).toBeNull()
  })

  test('builds Event JSON-LD for a single upcoming onsite Session with Place, address, geo, organizer, and no subEvent', () => {
    const result = buildEventJsonLd({
      locale: 'es',
      opportunity: makeOpportunity(),
      siteUrl: SITE_URL,
      now: NOW,
    })

    expect(result).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: 'Siembra en los cerros',
      description: 'Jornada de siembra comunitaria de árboles nativos.',
      url: 'https://cerca.example/es/voluntariados/opp-1',
      inLanguage: 'es',
      startDate: '2026-12-20T13:00:00.000Z',
      endDate: '2026-12-20T17:00:00.000Z',
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      isAccessibleForFree: true,
      location: {
        '@type': 'Place',
        name: 'Carrera 7 #45-10, Bogotá',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Carrera 7 #45-10',
          addressLocality: 'Bogotá',
          addressRegion: 'Cundinamarca',
          addressCountry: 'CO',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 4.6351,
          longitude: -74.0652,
        },
      },
      organizer: {
        '@type': 'Organization',
        name: 'Fundación Cerros Vivos',
        url: 'https://cerrosvivos.org',
      },
    })
  })

  test('falls back to the latest past Session when no upcoming Sessions remain', () => {
    const result = buildEventJsonLd({
      locale: 'es',
      opportunity: makeOpportunity({
        organization: { name: 'Colectivo Local', website: null },
        lat: null,
        lng: null,
        address: null,
        region: null,
        country: null,
        sessions: [
          {
            starts_at: '2026-12-01T14:00:00+00:00',
            ends_at: '2026-12-01T16:00:00+00:00',
          },
          {
            starts_at: '2026-12-10T14:00:00+00:00',
            ends_at: '2026-12-10T16:00:00+00:00',
          },
        ],
      }),
      siteUrl: SITE_URL,
      now: NOW,
    })

    expect(result).toMatchObject({
      startDate: '2026-12-10T14:00:00.000Z',
      endDate: '2026-12-10T16:00:00.000Z',
      organizer: {
        '@type': 'Organization',
        name: 'Colectivo Local',
      },
      location: {
        '@type': 'Place',
        name: 'Bogotá',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Bogotá',
        },
      },
    })
    expect((result?.organizer as Record<string, unknown>).url).toBeUndefined()
    expect((result?.location as Record<string, unknown>).geo).toBeUndefined()
  })

  test('maps remote Opportunities to OnlineEventAttendanceMode and VirtualLocation (using source_url when present)', () => {
    const publicCall = buildEventJsonLd({
      locale: 'en',
      opportunity: makeOpportunity({
        is_remote: true,
        source_url: 'https://external.org/call',
        address: null,
        city: null,
        lat: null,
        lng: null,
      }),
      siteUrl: SITE_URL,
      now: NOW,
    })

    expect(publicCall).toMatchObject({
      eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
      location: {
        '@type': 'VirtualLocation',
        url: 'https://external.org/call',
      },
    })

    const directRemote = buildEventJsonLd({
      locale: 'en',
      opportunity: makeOpportunity({
        is_remote: true,
        source_url: null,
      }),
      siteUrl: SITE_URL,
      now: NOW,
    })

    expect(directRemote).toMatchObject({
      eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
      location: {
        '@type': 'VirtualLocation',
        url: 'https://cerca.example/en/voluntariados/opp-1',
      },
    })
  })

  test('an Undated Opportunity emits no event, and a Public Call never claims to be free', () => {
    const source_url = 'https://external.org/call'
    const build = (o: Parameters<typeof makeOpportunity>[0]) =>
      buildEventJsonLd({
        locale: 'es',
        opportunity: makeOpportunity(o),
        siteUrl: SITE_URL,
        now: NOW,
      })
    expect(build({ source_url, sessions: [] })).toBeNull()
    expect(JSON.stringify(build({ source_url }))).not.toContain('isAccessibleForFree')
    // Nor one that stopped being a Public Call but charges.
    expect(JSON.stringify(build({ cost: 'El curso se paga' }))).not.toContain('isAccessibleForFree')
  })

  test('selects earliest upcoming Session as primary and attaches remaining Sessions as subEvent entries', () => {
    const result = buildEventJsonLd({
      locale: 'es',
      opportunity: makeOpportunity({
        sessions: [
          {
            starts_at: '2026-12-28T13:00:00+00:00',
            ends_at: '2026-12-28T17:00:00+00:00',
          },
          {
            starts_at: '2026-12-10T13:00:00+00:00',
            ends_at: '2026-12-10T17:00:00+00:00',
          },
          {
            starts_at: '2026-12-20T13:00:00+00:00',
            ends_at: '2026-12-20T17:00:00+00:00',
          },
        ],
      }),
      siteUrl: SITE_URL,
      now: NOW,
    })

    expect(result?.startDate).toBe('2026-12-20T13:00:00.000Z')
    expect(result?.endDate).toBe('2026-12-20T17:00:00.000Z')
    expect(result?.subEvent).toEqual([
      {
        '@type': 'Event',
        name: 'Siembra en los cerros',
        startDate: '2026-12-10T13:00:00.000Z',
        endDate: '2026-12-10T17:00:00.000Z',
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        isAccessibleForFree: true,
        location: result?.location,
      },
      {
        '@type': 'Event',
        name: 'Siembra en los cerros',
        startDate: '2026-12-28T13:00:00.000Z',
        endDate: '2026-12-28T17:00:00.000Z',
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        isAccessibleForFree: true,
        location: result?.location,
      },
    ])
  })
})
