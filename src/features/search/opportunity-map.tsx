'use client'

import 'maplibre-gl/dist/maplibre-gl.css'

import type { Feature, Polygon } from 'geojson'
import {
  LngLatBounds,
  Map as MlMap,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { DEFAULT_CENTER } from './filters'
import { MapUnavailable } from './map-unavailable'
import type { MapSlotProps } from './search-view'

import { CAUSE_COLORS } from '@/lib/causes'
import { publicEnv } from '@/lib/env'

export const REGION = 'us-east-2'

/** Amazon Location's standard style, following the system color scheme. */
export function mapStyle(key: string): string {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
  return `https://maps.geo.${REGION}.amazonaws.com/v2/styles/Standard/descriptor?key=${encodeURIComponent(key)}&color-scheme=${dark ? 'Dark' : 'Light'}`
}

// Bundled, maplibre derives the worker URL from the page; point it at the emitted worker file.
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href)

const NO_CIRCLE = { type: 'FeatureCollection' as const, features: [] }
/** West, south, east and north of Colombia. */
const COUNTRY: [number, number, number, number] = [-79.1, -4.3, -66.8, 12.6]

/** A closed ring approximating a circle of `km` around the centre (64 points). */
function circle(center: { lat: number; lng: number }, km: number): Feature<Polygon> {
  const ring: [number, number][] = []
  const dLat = km / 111.32
  const dLng = km / (111.32 * Math.cos((center.lat * Math.PI) / 180))
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI
    ring.push([center.lng + dLng * Math.cos(a), center.lat + dLat * Math.sin(a)])
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }
}

function points(
  results: MapSlotProps['results'],
  selectedId: string | null = null,
  highlightedId: string | null = null,
) {
  return {
    type: 'FeatureCollection' as const,
    features: results.flatMap((r) =>
      r.is_remote || r.lat === null || r.lng === null
        ? []
        : [
            {
              type: 'Feature' as const,
              properties: {
                id: r.id,
                color: CAUSE_COLORS[r.cause],
                mark: r.id === selectedId ? 2 : r.id === highlightedId ? 1 : 0,
              },
              geometry: { type: 'Point' as const, coordinates: [r.lng, r.lat] },
            },
          ],
    ),
  }
}

export function OpportunityMap({
  results,
  center,
  radiusKm,
  selectedId,
  highlightedId,
  onSelect,
}: MapSlotProps) {
  const t = useTranslations('search')
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const key = publicEnv.LOCATION_API_KEY
  const onSelectRef = useRef(onSelect)
  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    if (!key || !el.current) return
    let m: MlMap
    try {
      m = new MlMap({
        container: el.current,
        style: mapStyle(key),
        center: [DEFAULT_CENTER.lng, DEFAULT_CENTER.lat],
        zoom: 11,
        attributionControl: { compact: true },
      })
    } catch (e) {
      // Without WebGL it throws here, before there is an 'error' event to listen to.
      console.warn('map error', e)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- only creating the map tells it fails
      setFailed(true)
      return
    }
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    m.on('error', (e) => {
      // A style or tile that cannot load (bad key, network) leaves the list as the way in.
      if (!m.isStyleLoaded()) setFailed(true)
      console.warn('map error', e.error.message)
    })
    m.on('load', () => {
      m.addSource('radius', { type: 'geojson', data: NO_CIRCLE })
      m.addLayer({
        id: 'radius',
        type: 'line',
        source: 'radius',
        paint: { 'line-color': '#0f6b43', 'line-width': 2, 'line-dasharray': [2, 2] },
      })
      m.addSource('pins', { type: 'geojson', data: points([]) })
      m.addLayer({
        id: 'pins',
        type: 'circle',
        source: 'pins',
        // The selected pin (2) and the highlighted one (1) are drawn over the rest. The selected one is
        // a ring with a white centre: a dark border would be lost on the dark map.
        layout: { 'circle-sort-key': ['get', 'mark'] },
        paint: {
          'circle-color': ['match', ['get', 'mark'], 2, '#ffffff', ['get', 'color']],
          'circle-radius': ['match', ['get', 'mark'], 2, 8, 1, 10, 7],
          'circle-stroke-color': ['match', ['get', 'mark'], 2, ['get', 'color'], '#ffffff'],
          'circle-stroke-width': ['match', ['get', 'mark'], 2, 6, 1, 3, 2],
        },
      })
      m.on('click', (e) => {
        const id: unknown = m.queryRenderedFeatures(e.point, { layers: ['pins'] })[0]?.properties.id
        onSelectRef.current(typeof id === 'string' ? id : null)
      })
      m.on('mouseenter', 'pins', () => {
        m.getCanvas().style.cursor = 'pointer'
      })
      m.on('mouseleave', 'pins', () => {
        m.getCanvas().style.cursor = ''
      })
      setReady(true)
    })
    map.current = m
    return () => {
      m.remove()
      map.current = null
      setReady(false)
    }
    // The map is created once per key; centre, radius and pins are updated below.
  }, [key])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    void m.getSource<GeoJSONSource>('pins')?.setData(points(results, selectedId, highlightedId))
  }, [ready, results, selectedId, highlightedId])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    if (!center) {
      void m.getSource<GeoJSONSource>('radius')?.setData(NO_CIRCLE)
      const bounds = new LngLatBounds()
      for (const f of points(results).features)
        bounds.extend(f.geometry.coordinates as [number, number])
      // One pin, or several together, must not zoom into a single street.
      m.fitBounds(bounds.isEmpty() ? COUNTRY : bounds, { padding: 48, maxZoom: 12, duration: 0 })
      return
    }
    void m.getSource<GeoJSONSource>('radius')?.setData(circle(center, radiusKm))
    const dLat = radiusKm / 111.32
    const dLng = radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180))
    m.fitBounds(
      [
        [center.lng - dLng, center.lat - dLat],
        [center.lng + dLng, center.lat + dLat],
      ],
      { padding: 24, duration: 0 },
    )
  }, [ready, center?.lat, center?.lng, radiusKm, center ? null : results]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current
    const hit = results.find((r) => r.id === selectedId)
    if (!ready || !m || typeof hit?.lat !== 'number' || typeof hit.lng !== 'number') return
    const pin: [number, number] = [hit.lng, hit.lat]
    if (!m.getBounds().contains(pin)) m.easeTo({ center: pin, duration: 300 })
  }, [ready, selectedId, results])

  if (!key || failed) {
    return <MapUnavailable />
  }
  return (
    <div
      ref={el}
      role="region"
      aria-label={t('viewMap')}
      className="h-[60vh] min-h-80 w-full overflow-hidden lg:h-[calc(100vh-2rem)]"
    />
  )
}
