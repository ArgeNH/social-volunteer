import { describe, expect, test } from 'vitest'

import type { OpportunityOgInput } from './og-card'
import { renderDefaultOgImage, renderOpportunityOgImage } from './og-image'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const TWITTER_MAX_BYTES = 5 * 1024 * 1024

const SAMPLE_OPP: OpportunityOgInput = {
  title: 'Limpieza comunitaria del humedal Córdoba',
  cause: 'environment',
  is_remote: false,
  address: 'Humedal Córdoba',
  city: 'Bogotá',
  recurrence_text: null,
  is_sample: false,
  source_url: null,
  lat: 4.62,
  organization: {
    name: 'Red de Humedales',
    status: 'verified',
    owner_user_id: 'user-1',
    is_sample: false,
  },
  sessions: [
    {
      starts_at: '2026-12-19T14:00:00+00:00',
      ends_at: '2026-12-19T17:00:00+00:00',
    },
  ],
}

async function readValidPng(response: Response): Promise<Uint8Array> {
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toContain('image/png')
  const bytes = new Uint8Array(await response.arrayBuffer())
  expect(Array.from(bytes.slice(0, 8))).toEqual(PNG_SIGNATURE)
  expect(bytes.byteLength).toBeGreaterThan(1_000)
  expect(bytes.byteLength).toBeLessThan(TWITTER_MAX_BYTES)
  return bytes
}

describe('OG image rendering', () => {
  test('renders valid localized default PNG images for es and en within size limits', async () => {
    const esBytes = await readValidPng(await renderDefaultOgImage('es'))
    const enBytes = await readValidPng(await renderDefaultOgImage('en'))

    expect(Buffer.compare(esBytes, enBytes)).not.toBe(0)
  })

  test('renders a valid Opportunity PNG image and falls back gracefully when missing', async () => {
    const oppBytes = await readValidPng(await renderOpportunityOgImage('es', SAMPLE_OPP))
    const fallbackBytes = await readValidPng(await renderOpportunityOgImage('es', null))
    const defaultBytes = await readValidPng(await renderDefaultOgImage('es'))

    expect(Buffer.compare(oppBytes, defaultBytes)).not.toBe(0)
    expect(Buffer.compare(fallbackBytes, defaultBytes)).toBe(0)
  })
})
