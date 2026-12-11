'use client'

import 'maplibre-gl/dist/maplibre-gl.css'

import type { Feature, Polygon } from 'geojson'
import { Map as MlMap, NavigationControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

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

function points(results: MapSlotProps['results'], selectedId: string | null) {
  return {
    type: 'FeatureCollection' as const,
    features: results.flatMap((r) =>
      r.is_remote || r.lat === null || r.lng === null
        ? []
        : [
            {
              type: 'Feature' as const,
              properties: { id: r.id, color: CAUSE_COLORS[r.cause], selected: r.id === selectedId },
              geometry: { type: 'Point' as const, coordinates: [r.lng, r.lat] },
            },
          ],
    ),
  }
}

export function OpportunityMap({ results, center, radiusKm, selectedId, onSelect }: MapSlotProps) {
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
    const m = new MlMap({
      container: el.current,
      style: mapStyle(key),
      center: [center.lng, center.lat],
      zoom: 11,
      attributionControl: { compact: true },
    })
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    m.on('error', (e) => {
      // A style or tile that cannot load (bad key, network) leaves the list as the way in.
      if (!m.isStyleLoaded()) setFailed(true)
      console.warn('map error', e.error.message)
    })
    m.on('load', () => {
      m.addSource('radius', { type: 'geojson', data: circle(center, radiusKm) })
      m.addLayer({
        id: 'radius',
        type: 'line',
        source: 'radius',
        paint: { 'line-color': '#1e2a78', 'line-width': 2, 'line-dasharray': [2, 2] },
      })
      m.addSource('pins', { type: 'geojson', data: points([], null) })
      m.addLayer({
        id: 'pins',
        type: 'circle',
        source: 'pins',
        paint: {
          'circle-color': ['get', 'color'],
          'circle-radius': ['case', ['get', 'selected'], 10, 7],
          'circle-stroke-color': ['case', ['get', 'selected'], '#141833', '#ffffff'],
          'circle-stroke-width': ['case', ['get', 'selected'], 3, 2],
        },
      })
      m.on('click', 'pins', (e) => {
        const id: unknown = e.features?.[0]?.properties.id
        if (typeof id === 'string') onSelectRef.current(id)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    void m.getSource<GeoJSONSource>('pins')?.setData(points(results, selectedId))
  }, [ready, results, selectedId])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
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
  }, [ready, center.lat, center.lng, radiusKm]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current
    const hit = results.find((r) => r.id === selectedId)
    if (!ready || !m || typeof hit?.lat !== 'number' || typeof hit.lng !== 'number') return
    m.easeTo({ center: [hit.lng, hit.lat], duration: 300 })
  }, [ready, selectedId, results])

  if (!key || failed) {
    return (
      <p role="status" className="rounded border border-current/20 p-4 text-sm">
        {t('mapUnavailable')}
      </p>
    )
  }
  return (
    <div
      ref={el}
      role="region"
      aria-label={t('viewMap')}
      className="h-[60vh] min-h-80 w-full overflow-hidden rounded border border-current/20 lg:h-[calc(100vh-2rem)]"
    />
  )
}
