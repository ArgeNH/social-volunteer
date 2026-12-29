'use client'

import 'maplibre-gl/dist/maplibre-gl.css'

import { Map as MlMap, Marker, NavigationControl } from 'maplibre-gl'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { mapStyle } from '@/features/search/opportunity-map'
import { publicEnv } from '@/lib/env'

interface Point {
  lat: number
  lng: number
}

const BOGOTA: Point = { lat: 4.6097, lng: -74.0817 }
const round = (n: number) => Math.round(n * 1e6) / 1e6

/** A click on the map puts or moves the pin; the lat/lng inputs do the same without a pointer. */
export function LocationPicker({
  value,
  onChange,
}: {
  value: Point | null
  onChange: (v: Point) => void
}) {
  const t = useTranslations('opportunityForm')
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const marker = useRef<Marker | null>(null)
  const [failed, setFailed] = useState(false)
  // Typed text, so a half-written number ("4.") is not lost; reported once both parse.
  const [text, setText] = useState({
    lat: value?.lat.toString() ?? '',
    lng: value?.lng.toString() ?? '',
  })
  const key = publicEnv.LOCATION_API_KEY
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    if (!key || !el.current) return
    const start = value ?? BOGOTA
    let m: MlMap
    try {
      m = new MlMap({
        container: el.current,
        style: mapStyle(key),
        center: [start.lng, start.lat],
        zoom: value ? 15 : 11,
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
      if (!m.isStyleLoaded()) setFailed(true)
      console.warn('map error', e.error.message)
    })
    m.on('click', (e) => {
      const v = { lat: round(e.lngLat.lat), lng: round(e.lngLat.lng) }
      setText({ lat: String(v.lat), lng: String(v.lng) })
      onChangeRef.current(v)
    })
    map.current = m
    return () => {
      m.remove()
      map.current = null
      marker.current = null
    }
    // Created once per key; the pin follows `value` below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    const m = map.current
    if (!m || !value) return
    marker.current ??= new Marker({ color: '#0f6b43' }).setLngLat([value.lng, value.lat]).addTo(m)
    marker.current.setLngLat([value.lng, value.lat])
  }, [value])

  const input = (name: 'lat' | 'lng', limit: number) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`opp-${name}`}>{t(`fields.${name}`)}</label>
      <input
        id={`opp-${name}`}
        name={name}
        type="number"
        step="any"
        min={-limit}
        max={limit}
        inputMode="decimal"
        value={text[name]}
        onChange={(e) => {
          const next = { ...text, [name]: e.target.value }
          setText(next)
          const v = { lat: Number(next.lat), lng: Number(next.lng) }
          if (next.lat && next.lng && Number.isFinite(v.lat) && Number.isFinite(v.lng)) {
            onChange(v)
            map.current?.easeTo({ center: [v.lng, v.lat], duration: 300 })
          }
        }}
        className="field-input"
      />
    </div>
  )

  return (
    <div className="flex flex-col gap-3">
      {key && !failed && (
        <>
          <p className="text-sm">{t('mapHelp')}</p>
          <div
            ref={el}
            role="region"
            aria-label={t('mapLabel')}
            className="h-80 w-full overflow-hidden rounded-2xl"
          />
        </>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {input('lat', 90)}
        {input('lng', 180)}
      </div>
    </div>
  )
}
