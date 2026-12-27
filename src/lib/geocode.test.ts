import { describe, expect, test } from 'vitest'

import { geocodeCity } from './geocode'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('geocodeCity', () => {
  test('calls Amazon Location Places v2 geocode and swaps GeoJSON [lng, lat] into lat/lng', async () => {
    let capturedUrl = ''
    let capturedInit: RequestInit | undefined
    const fetchImpl: typeof fetch = (url, init) => {
      capturedUrl = typeof url === 'string' ? url : ''
      capturedInit = init
      return Promise.resolve(
        jsonResponse({
          ResultItems: [
            {
              Title: 'Medellín, Antioquia, Colombia',
              Address: {
                Label: 'Medellín, Antioquia, Colombia',
                Locality: 'Medellín',
              },
              Position: [-75.5636, 6.2518],
            },
          ],
        }),
      )
    }

    const result = await geocodeCity('Medellin', {
      apiKey: 'v1.public.test-key',
      locale: 'es',
      referer: 'https://social-volunteer.argenh.dev',
      fetchImpl,
    })

    expect(capturedUrl).toBe(
      'https://places.geo.us-east-2.amazonaws.com/v2/geocode?key=v1.public.test-key',
    )
    expect(capturedInit?.method).toBe('POST')
    expect(new Headers(capturedInit?.headers).get('referer')).toBe(
      'https://social-volunteer.argenh.dev/',
    )
    const rawBody = typeof capturedInit?.body === 'string' ? capturedInit.body : ''
    expect(JSON.parse(rawBody)).toEqual({
      QueryText: 'Medellin',
      Filter: { IncludeCountries: ['COL'], IncludePlaceTypes: ['Locality'] },
      Language: 'es',
      MaxResults: 1,
      IntendedUse: 'Storage',
    })
    expect(result).toEqual({
      ok: true,
      city: 'Medellín',
      lat: 6.2518,
      lng: -75.5636,
      source: 'location',
    })
  })

  test('returns not_found when Amazon Location responds 200 with no results', async () => {
    const fetchImpl: typeof fetch = () => Promise.resolve(jsonResponse({ ResultItems: [] }))

    const result = await geocodeCity('Ciudad Inventada', {
      apiKey: 'v1.public.test-key',
      locale: 'es',
      fetchImpl,
    })

    expect(result).toEqual({ ok: false, reason: 'not_found' })
  })

  test('falls back to known Colombian cities when API key is missing or Location returns 403', async () => {
    const noKey = await geocodeCity('  bogota  ', { apiKey: '', locale: 'es' })
    expect(noKey).toEqual({
      ok: true,
      city: 'Bogotá',
      lat: 4.6097,
      lng: -74.0817,
      source: 'fallback',
    })

    const forbidden = await geocodeCity('Medellín, Antioquia', {
      apiKey: 'v1.public.tiles-only',
      locale: 'en',
      fetchImpl: () => Promise.resolve(new Response('Forbidden', { status: 403 })),
    })
    expect(forbidden).toEqual({
      ok: true,
      city: 'Medellín',
      lat: 6.2442,
      lng: -75.5812,
      source: 'fallback',
    })
  })

  test('returns unavailable when Location fails and the city is not in the fallback table', async () => {
    const result = await geocodeCity('Pueblo Inventado', {
      apiKey: 'v1.public.test-key',
      locale: 'es',
      fetchImpl: () => Promise.reject(new Error('network down')),
    })

    expect(result).toEqual({ ok: false, reason: 'unavailable' })
  })

  test('returns not_found for a blank query without calling fetch', async () => {
    let called = false
    const result = await geocodeCity('   ', {
      apiKey: 'v1.public.test-key',
      locale: 'es',
      fetchImpl: () => {
        called = true
        return Promise.resolve(jsonResponse({ ResultItems: [] }))
      },
    })

    expect(called).toBe(false)
    expect(result).toEqual({ ok: false, reason: 'not_found' })
  })
})
