import { describe, expect, test } from 'vitest'

import {
  buildLlmsFullTxt,
  buildLlmsTxt,
  createLlmsRouteResponse,
  loadLlmsOpportunities,
  type LlmsOpportunity,
} from './geo-llms'

import type { BackendClient } from '@/lib/backend/browser'

const SITE_URL = 'https://cerca.example'
const MANAGED = { status: 'verified', owner_user_id: 'user-1', is_sample: false } as const

function makeOpportunity(overrides: Partial<LlmsOpportunity> = {}): LlmsOpportunity {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Siembra en los cerros',
    description: 'Jornada comunitaria de reforestación en los cerros orientales.',
    cause: 'environment',
    is_remote: false,
    address: 'Cra 7 # 45-10',
    city: 'Bogotá',
    region: 'Cundinamarca',
    country: 'CO',
    recurrence_text: null,
    source_url: null,
    lat: 4.62,
    is_sample: false,
    created_at: '2026-12-01T12:00:00+00:00',
    organization: { name: 'Fundación Verde', website: 'https://verde.example', ...MANAGED },
    sessions: [
      {
        starts_at: '2026-12-20T14:00:00+00:00',
        ends_at: '2026-12-20T17:00:00+00:00',
      },
    ],
    ...overrides,
  }
}

describe('buildLlmsTxt', () => {
  test('renders llmstxt.org structure with H1, blockquote, localized public routes, active opportunities, and excludes sample opportunities', () => {
    const direct = makeOpportunity()
    const publicCall = makeOpportunity({
      id: '22222222-2222-4222-8222-222222222222',
      title: 'Mentoría digital',
      description: 'Acompañamiento remoto a jóvenes en habilidades digitales.',
      is_remote: true,
      address: null,
      city: null,
      region: null,
      source_url: 'https://aliado.example/convocatoria',
      organization: { name: 'Red Educativa', website: null, ...MANAGED, owner_user_id: null },
    })
    const sample = makeOpportunity({
      id: '33333333-3333-4333-8333-333333333333',
      title: 'Ejemplo de voluntariado',
      is_sample: true,
    })

    const output = buildLlmsTxt(`${SITE_URL}/`, [direct, publicCall, sample])
    const lines = output.split('\n')

    expect(lines[0]).toBe('# Una Mano')
    expect(lines.find((line) => line.startsWith('> '))).toBeTruthy()
    expect(output.indexOf('# Una Mano')).toBeLessThan(output.indexOf('> '))
    expect(output.indexOf('> ')).toBeLessThan(output.indexOf('## '))

    // Localized public routes (es + en) with absolute canonical URLs
    expect(output).toContain('https://cerca.example/es')
    expect(output).toContain('https://cerca.example/en')
    expect(output).toContain('https://cerca.example/es/buscar')
    expect(output).toContain('https://cerca.example/en/buscar')
    expect(output).toContain('https://cerca.example/es/para-organizaciones')
    expect(output).toContain('https://cerca.example/en/para-organizaciones')
    expect(output).toContain('https://cerca.example/llms-full.txt')

    // Active non-sample Opportunities (including Public Calls) with both ES and EN links
    expect(output).toContain(
      '- [Siembra en los cerros](https://cerca.example/es/voluntariados/11111111-1111-4111-8111-111111111111) ([EN](https://cerca.example/en/voluntariados/11111111-1111-4111-8111-111111111111)):',
    )
    expect(output).toContain(
      '- [Mentoría digital](https://cerca.example/es/voluntariados/22222222-2222-4222-8222-222222222222) ([EN](https://cerca.example/en/voluntariados/22222222-2222-4222-8222-222222222222)):',
    )

    // Only organizations with an administrator are presented as verified
    expect(output).toContain(': Fundación Verde (verified) · ')
    expect(output).toContain(': Red Educativa (no administrator on Una Mano) · ')
    expect(output).not.toContain('with verified organizations')

    // Sample Opportunities are excluded
    expect(output).not.toContain('Ejemplo de voluntariado')
    expect(output).not.toContain('33333333-3333-4333-8333-333333333333')
  })

  test('omits the active opportunities section cleanly when none are available', () => {
    const output = buildLlmsTxt(SITE_URL, [makeOpportunity({ is_sample: true })])
    expect(output).toContain('# Una Mano')
    expect(output).toContain('## Public Pages')
    expect(output).not.toContain('## Active Opportunities')
  })
})

describe('buildLlmsFullTxt', () => {
  test('renders concise Markdown entries with organization, modality/location, schedule, public call source, canonical links, and excludes sample opportunities', () => {
    const now = Date.parse('2026-12-15T12:00:00Z')
    const onsite = makeOpportunity({
      sessions: [
        { starts_at: '2026-12-10T14:00:00+00:00', ends_at: '2026-12-10T17:00:00+00:00' },
        { starts_at: '2026-12-20T14:00:00+00:00', ends_at: '2026-12-20T17:00:00+00:00' },
        { starts_at: '2026-12-27T14:00:00+00:00', ends_at: '2026-12-27T17:00:00+00:00' },
      ],
    })
    const remotePublicCall = makeOpportunity({
      id: '22222222-2222-4222-8222-222222222222',
      title: 'Mentoría digital',
      description: 'Acompañamiento remoto\n\nen habilidades digitales.',
      cause: 'education',
      is_remote: true,
      address: null,
      city: null,
      region: null,
      country: null,
      recurrence_text: 'Todos los miércoles, 18:00',
      source_url: 'https://aliado.example/convocatoria',
      organization: { name: 'Red Educativa', website: null, ...MANAGED, owner_user_id: null },
      sessions: [],
    })
    const sample = makeOpportunity({
      id: '33333333-3333-4333-8333-333333333333',
      title: 'Ejemplo oculto',
      is_sample: true,
    })

    const output = buildLlmsFullTxt(SITE_URL, [onsite, remotePublicCall, sample], now)

    expect(output.startsWith('# Una Mano — Active Opportunities\n')).toBe(true)

    // Direct onsite Opportunity
    expect(output).toContain('## Siembra en los cerros')
    expect(output).toContain('- Organization: Fundación Verde (https://verde.example)')
    expect(output).toContain('- Organization status: Verified')
    expect(output).toContain(
      '- Modality & Location: In-person — Cra 7 # 45-10, Bogotá, Cundinamarca, CO',
    )
    expect(output).toContain(
      '- Schedule: Next session 2026-12-20T14:00:00+00:00 to 2026-12-20T17:00:00+00:00 (2 upcoming sessions)',
    )
    expect(output).toContain(
      '- Canonical URL (ES): https://cerca.example/es/voluntariados/11111111-1111-4111-8111-111111111111',
    )
    expect(output).toContain(
      '- Canonical URL (EN): https://cerca.example/en/voluntariados/11111111-1111-4111-8111-111111111111',
    )

    // Remote Public Call with recurrence_text and external source_url
    expect(output).toContain('## Mentoría digital')
    expect(output).toContain('- Organization: Red Educativa')
    expect(output).toContain(
      '- Organization status: No administrator on Una Mano (details transcribed from its public call)',
    )
    expect(output).toContain(
      '- Type: Public Call (external application: https://aliado.example/convocatoria)',
    )
    expect(output).toContain('- Modality & Location: Remote')
    expect(output).toContain('- Schedule: Todos los miércoles, 18:00')
    expect(output).toContain('Acompañamiento remoto en habilidades digitales.')

    // Sample Opportunity excluded
    expect(output).not.toContain('Ejemplo oculto')
    expect(output).not.toContain('33333333-3333-4333-8333-333333333333')
  })

  test('an Undated Opportunity in several cities says the source gives no date', () => {
    const output = buildLlmsFullTxt(SITE_URL, [
      makeOpportunity({
        address: null,
        city: null,
        region: null,
        lat: null,
        source_url: 'https://aliado.example/convocatoria',
        sessions: [],
      }),
    ])
    expect(output).toContain('- Modality & Location: In-person — Several cities')
    expect(output).toContain('- Schedule: No date published by the source')
  })

  test('renders a clean fallback message when no active opportunities exist', () => {
    const output = buildLlmsFullTxt(SITE_URL, [makeOpportunity({ is_sample: true })])
    expect(output).toContain('# Una Mano — Active Opportunities')
    expect(output).toContain('No active Opportunities are currently listed.')
  })
})

function fakeBackendClient(result: { data: unknown; error: { code: string } | null }) {
  const filters: [string, unknown][] = []
  let table = ''
  const chain = {
    select: () => chain,
    eq: (col: string, value: unknown) => {
      filters.push([col, value])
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

describe('loadLlmsOpportunities', () => {
  test('queries published non-sample opportunities and defensively excludes sample rows', async () => {
    const direct = makeOpportunity()
    const publicCall = makeOpportunity({
      id: '22222222-2222-4222-8222-222222222222',
      title: 'Convocatoria externa',
      source_url: 'https://aliado.example/apply',
    })
    const sample = makeOpportunity({
      id: '33333333-3333-4333-8333-333333333333',
      title: 'Muestra',
      is_sample: true,
    })

    const { client, filters, getTable } = fakeBackendClient({
      data: [direct, publicCall, sample],
      error: null,
    })

    const rows = await loadLlmsOpportunities(client)

    expect(getTable()).toBe('opportunities')
    expect(filters).toEqual([
      ['status', 'published'],
      ['is_sample', false],
    ])
    expect(rows.map((r) => r.id)).toEqual([direct.id, publicCall.id])
  })

  test('throws when the backend returns an error', async () => {
    const { client } = fakeBackendClient({ data: null, error: { code: '500' } })
    await expect(loadLlmsOpportunities(client)).rejects.toThrow('500')
  })
})

describe('createLlmsRouteResponse', () => {
  test('returns markdown response with loaded opportunities and falls back cleanly on error', async () => {
    const { client } = fakeBackendClient({ data: [makeOpportunity()], error: null })
    const okRes = await createLlmsRouteResponse(() => client, buildLlmsTxt, SITE_URL)
    expect(okRes.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8')
    expect(await okRes.text()).toContain('Siembra en los cerros')

    const fallbackRes = await createLlmsRouteResponse(
      () => {
        throw new Error('offline')
      },
      buildLlmsTxt,
      SITE_URL,
    )
    expect(fallbackRes.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8')
    expect(await fallbackRes.text()).not.toContain('## Active Opportunities')
  })
})
