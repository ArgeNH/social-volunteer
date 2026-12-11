import { expect, test } from 'vitest'

import { getLandingData, mapPins, mapUrl, projectPin, stickerCards } from './landing-data'

import type { SearchResult } from '@/features/search/search-opportunities'
import type { BackendClient } from '@/lib/backend/browser'

const row = (id: string, source_url: string | null = null, is_sample = !source_url) => ({
  id,
  source_url,
  is_sample,
  title: id,
})

function fakeClient(fail = false) {
  const client = {
    rpc: (fn: string, args?: { p_radius_km?: number }) => {
      if (fail) return Promise.resolve({ data: null, error: { code: '500' } })
      if (fn === 'opportunity_places')
        return Promise.resolve({
          data: [
            { country: 'CO', region: 'Bogotá D.C.', city: 'Bogotá', total: 40 },
            { country: null, region: null, city: null, total: 10 },
          ],
          error: null,
        })
      const wide = (args?.p_radius_km ?? 10) >= 100
      return Promise.resolve({
        data: wide
          ? [
              row('a'),
              row('pub1', 'https://x.org'),
              row('b'),
              row('pub2', 'https://y.org'),
              row('pub3', 'https://z.org'),
              row('pub4', 'https://w.org'),
            ]
          : [row('real', 'https://x.org'), row('b'), row('c'), row('d'), row('e')],
        error: null,
      })
    },
  } as unknown as BackendClient
  return client
}

test('counts opportunities and places, keeps 4 nearby and the public calls', async () => {
  const d = await getLandingData(fakeClient())
  expect(d.total).toBe(50)
  expect(d.places).toBe(1) // the remote row has no place
  expect(d.preview.map((r) => r.id)).toEqual(['real', 'b', 'c', 'd'])
  expect(d.pins).toHaveLength(5)
  // At most 3 cards fit the section; the count still says how many there are.
  expect(d.publicCalls.map((r) => r.id)).toEqual(['pub1', 'pub2', 'pub3'])
  expect(d.callCount).toBe(4)
  // The "Sample" legend never lands on a real row, even when a real one is the nearest.
  expect(d.sample?.id).toBe('b')
})

test('returns zeros instead of throwing when the backend fails', async () => {
  await expect(getLandingData(fakeClient(true))).resolves.toEqual({
    total: 0,
    places: 0,
    preview: [],
    pins: [],
    publicCalls: [],
    callCount: 0,
    sample: null,
  })
})

test('projectPin puts the centre in the middle and north up', () => {
  const c = { lat: 4.6097, lng: -74.0817 }
  const size = { width: 800, height: 500 }
  expect(projectPin(c, 13, size, c)).toEqual({ x: 400, y: 250 })
  const north = projectPin(c, 13, size, { lat: 4.62, lng: -74.0817 })
  expect(north.x).toBeCloseTo(400, 5)
  expect(north.y).toBeLessThan(250)
  const east = projectPin(c, 13, size, { lat: 4.6097, lng: -74.07 })
  expect(east.x).toBeGreaterThan(400)
})

const r = (id: string, extra: object = {}) =>
  ({
    id,
    is_sample: false,
    lat: 4.6097,
    lng: -74.0817,
    cause: 'animals',
    ...extra,
  }) as unknown as SearchResult

test('sticker cards: public calls first, no repeats, at most 6', () => {
  const ids = stickerCards({
    publicCalls: [r('p1'), r('p2')],
    preview: [r('p1'), r('a'), r('b'), r('c'), r('d'), r('e')],
  }).map((x) => x.id)
  expect(ids).toEqual(['p1', 'p2', 'a', 'b', 'c', 'd'])
  expect(stickerCards({ publicCalls: [], preview: [] })).toEqual([])
})

test('map pins: centre at 50/50, samples and far or unplaced rows left out', () => {
  const pins = mapPins([
    r('c'),
    r('s', { is_sample: true }),
    r('far', { lat: 6.25, lng: -75.56 }),
    r('none', { lat: null, lng: null }),
  ])
  expect(pins).toEqual([{ id: 'c', cause: 'animals', x: 50, y: 50 }])
  expect(mapPins([])).toEqual([])
})

test('map url needs a key', () => {
  expect(mapUrl(undefined)).toBeNull()
  expect(mapUrl('k')).toContain('zoom=12')
})
