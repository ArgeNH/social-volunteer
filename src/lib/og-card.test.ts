import { describe, expect, test } from 'vitest'

import { buildDefaultOgCard, buildOpportunityOgCard, type OpportunityOgInput } from './og-card'

const BASE_OPPORTUNITY: OpportunityOgInput = {
  title: 'Siembra de árboles nativos en los cerros orientales',
  cause: 'environment',
  is_remote: false,
  address: 'Parque Nacional',
  city: 'Bogotá',
  recurrence_text: 'Todos los sábados por la mañana',
  is_sample: false,
  source_url: null,
  lat: 4.62,
  organization: {
    name: 'Fundación Cerros Vivos',
    status: 'verified',
    owner_user_id: 'user-1',
    is_sample: false,
  },
  sessions: [
    {
      starts_at: '2026-12-19T14:00:00+00:00', // 9:00 a. m. in America/Bogota
      ends_at: '2026-12-19T17:00:00+00:00',
    },
    {
      starts_at: '2026-12-26T14:00:00+00:00',
      ends_at: '2026-12-26T17:00:00+00:00',
    },
  ],
}

describe('buildDefaultOgCard', () => {
  test('returns localized Spanish brand copy for es and unknown locales', () => {
    const esCard = buildDefaultOgCard('es')
    expect(esCard).toEqual({
      brand: 'Una Mano',
      eyebrow: 'Voluntariado cerca de ti',
      headline: 'Echa una mano cerca de ti.',
      subtitle: 'Voluntariados verificados con fecha, lugar y quién organiza.',
      badge: 'Gratis · Sin cuenta para buscar',
      alt: 'Una Mano — Voluntariado cerca de ti',
    })

    expect(buildDefaultOgCard('fr')).toEqual(esCard)
  })

  test('returns localized English brand copy for en', () => {
    expect(buildDefaultOgCard('en')).toEqual({
      brand: 'Una Mano',
      eyebrow: 'Volunteering near you',
      headline: 'Lend a hand near you.',
      subtitle: 'Verified volunteering with date, place and who organizes it.',
      badge: 'Free · No account needed to search',
      alt: 'Una Mano — Volunteering near you',
    })
  })
})

const NOW = Date.parse('2026-12-15T12:00:00Z')

describe('buildOpportunityOgCard', () => {
  test('formats an onsite Opportunity with its earliest upcoming Session in Bogotá time', () => {
    const card = buildOpportunityOgCard('es', BASE_OPPORTUNITY, NOW)

    expect(card.brand).toBe('Una Mano')
    expect(card.title).toBe('Siembra de árboles nativos en los cerros orientales')
    expect(card.organization).toBe('Fundación Cerros Vivos')
    expect(card.orgBadge).toBe('Verificada')
    expect(card.causeLabel).toBe('Ambiente')
    expect(card.causeColor).toBe('#1b7f3b')
    expect(card.tag).toBeNull()
    expect(card.modalityLabel).toBe('Presencial')
    expect(card.location).toBe('Parque Nacional, Bogotá')
    expect(card.schedule).toMatch(/19/)
    expect(card.schedule).toMatch(/9:00/)
    expect(card.alt).toBe(
      'Siembra de árboles nativos en los cerros orientales — Fundación Cerros Vivos · Una Mano',
    )
  })

  test('omits time for all-day Sessions and formats in English when locale is en', () => {
    const card = buildOpportunityOgCard(
      'en',
      {
        ...BASE_OPPORTUNITY,
        cause: 'education',
        sessions: [
          {
            starts_at: '2026-12-20T05:00:00+00:00', // 00:00 Bogotá
            ends_at: '2026-12-21T04:59:00+00:00', // 23:59 Bogotá
          },
        ],
      },
      NOW,
    )

    expect(card.causeLabel).toBe('Education')
    expect(card.orgBadge).toBe('Verified')
    expect(card.modalityLabel).toBe('In person')
    expect(card.schedule).toMatch(/Dec 20/)
    expect(card.schedule).not.toMatch(/12:00|00:00/)
  })

  test('ignores past Sessions and picks the next upcoming Session, falling back to recurrence when all are past', () => {
    const withPastAndFuture = buildOpportunityOgCard(
      'es',
      {
        ...BASE_OPPORTUNITY,
        sessions: [
          {
            starts_at: '2026-12-10T14:00:00+00:00',
            ends_at: '2026-12-10T17:00:00+00:00',
          },
          {
            starts_at: '2026-12-26T14:00:00+00:00',
            ends_at: '2026-12-26T17:00:00+00:00',
          },
        ],
      },
      NOW,
    )
    expect(withPastAndFuture.schedule).toMatch(/26/)
    expect(withPastAndFuture.schedule).not.toMatch(/10/)

    const onlyPast = buildOpportunityOgCard(
      'es',
      {
        ...BASE_OPPORTUNITY,
        sessions: [
          {
            starts_at: '2026-12-10T14:00:00+00:00',
            ends_at: '2026-12-10T17:00:00+00:00',
          },
        ],
      },
      NOW,
    )
    expect(onlyPast.schedule).toBe('Todos los sábados por la mañana')
  })

  test('falls back to recurrence_text when no Sessions exist, and marks Remote & Public Call', () => {
    const card = buildOpportunityOgCard(
      'en',
      {
        ...BASE_OPPORTUNITY,
        is_remote: true,
        address: null,
        city: null,
        source_url: 'https://org.example/call',
        sessions: [],
      },
      NOW,
    )

    expect(card.modalityLabel).toBe('Remote')
    expect(card.location).toBe('Remote')
    expect(card.schedule).toBe('Todos los sábados por la mañana')
    expect(card.tag).toEqual({ kind: 'public_call', label: 'Public call' })
  })

  test('an Undated Opportunity in several cities says so in both languages', () => {
    const opp = {
      ...BASE_OPPORTUNITY,
      address: null,
      city: null,
      lat: null,
      recurrence_text: null,
      source_url: 'https://org.example/call',
      sessions: [],
    }
    expect(buildOpportunityOgCard('es', opp, NOW)).toMatchObject({
      schedule: 'Sin fecha publicada',
      location: 'Varias ciudades',
    })
    expect(buildOpportunityOgCard('en', opp, NOW)).toMatchObject({
      schedule: 'No date published',
      location: 'Several cities',
    })
  })

  test('labels an Unclaimed Organization instead of showing it as verified', () => {
    const opp = {
      ...BASE_OPPORTUNITY,
      organization: { ...BASE_OPPORTUNITY.organization, owner_user_id: null },
    }
    expect(buildOpportunityOgCard('es', opp, NOW).orgBadge).toBe('Sin administrador en Una Mano')
    expect(buildOpportunityOgCard('en', opp, NOW).orgBadge).toBe('No administrator on Una Mano')
  })

  test('marks Sample Opportunities, handles missing schedule/location, and truncates long titles', () => {
    const longTitle =
      'Jornada comunitaria extraordinaria de acompañamiento escolar, lectura compartida y talleres creativos para niños y niñas en el sur de la ciudad'
    const card = buildOpportunityOgCard(
      'es',
      {
        ...BASE_OPPORTUNITY,
        title: longTitle,
        is_sample: true,
        address: null,
        city: null,
        recurrence_text: null,
        organization: {
          name: 'Red Vecinal',
          status: 'verified',
          owner_user_id: null,
          is_sample: true,
        },
        sessions: [],
      },
      NOW,
    )

    expect(card.tag).toEqual({ kind: 'sample', label: 'Ejemplo' })
    expect(card.orgBadge).toBeNull()
    expect(card.location).toBe('Presencial')
    expect(card.schedule).toBe('Consultar fechas')
    expect(card.title.length).toBeLessThanOrEqual(96)
    expect(card.title.endsWith('…')).toBe(true)
  })
})
