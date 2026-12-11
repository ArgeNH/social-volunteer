'use client'

import { useTranslations } from 'next-intl'

import { patchFilters, type SearchFilters, type SearchMode } from './filters'
import type { Place } from './search-opportunities'

import { CAUSES, isCause } from '@/lib/causes'

const RADII = [1, 2, 5, 10, 25, 50, 100] as const
const MODES: SearchMode[] = ['any', 'onsite', 'remote']

const placeKey = (p: { country?: string | null; region?: string | null; city?: string | null }) =>
  [p.country ?? '', p.region ?? '', p.city ?? ''].join('|')

export function FiltersForm({
  filters,
  places,
  onChange,
}: {
  filters: SearchFilters
  places: Place[]
  onChange: (f: SearchFilters) => void
}) {
  const t = useTranslations('search')
  const tc = useTranslations('causes')
  const field =
    'w-full rounded border border-current/40 bg-transparent px-2 py-1.5 focus-visible:outline-2 focus-visible:outline-link'
  const label = 'flex flex-col gap-1 text-sm font-bold'
  const radii = RADII.includes(filters.radiusKm as (typeof RADII)[number])
    ? RADII
    : [...RADII, filters.radiusKm].sort((a, b) => a - b)
  const currentPlace = filters.city ? placeKey(filters) : ''
  return (
    <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
      <legend className="sr-only">{t('filters')}</legend>
      <label className={label}>
        {t('radius')}
        <select
          className={field}
          value={filters.radiusKm}
          onChange={(e) => {
            onChange(patchFilters(filters, { radiusKm: Number(e.target.value) }))
          }}
        >
          {radii.map((km) => (
            <option key={km} value={km}>
              {t('radiusValue', { km })}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        {t('cause')}
        <select
          className={field}
          value={filters.cause ?? ''}
          onChange={(e) => {
            const v = e.target.value
            onChange(patchFilters(filters, { cause: isCause(v) ? v : undefined }))
          }}
        >
          <option value="">{t('anyCause')}</option>
          {CAUSES.map((c) => (
            <option key={c} value={c}>
              {tc(c)}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        {t('place')}
        <select
          className={field}
          value={currentPlace}
          onChange={(e) => {
            const p = places.find((x) => placeKey(x) === e.target.value)
            onChange(
              patchFilters(filters, {
                // A place replaces the point: search the whole place, not a radius around it.
                lat: p ? undefined : filters.lat,
                lng: p ? undefined : filters.lng,
                country: p?.country ?? undefined,
                region: p?.region ?? undefined,
                city: p?.city ?? undefined,
              }),
            )
          }}
        >
          <option value="">{t('anyPlace')}</option>
          {places.map((p) => (
            <option key={placeKey(p)} value={placeKey(p)}>
              {p.city} ({p.total})
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        {t('mode')}
        <select
          className={field}
          value={filters.mode}
          onChange={(e) => {
            const m = MODES.find((x) => x === e.target.value) ?? 'any'
            onChange(patchFilters(filters, { mode: m }))
          }}
        >
          {MODES.map((m) => (
            <option key={m} value={m}>
              {t(`modes.${m}`)}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        {t('from')}
        <input
          type="date"
          className={field}
          value={filters.from ?? ''}
          onChange={(e) => {
            onChange(patchFilters(filters, { from: e.target.value || undefined }))
          }}
        />
      </label>
      <label className={label}>
        {t('to')}
        <input
          type="date"
          className={field}
          value={filters.to ?? ''}
          min={filters.from}
          onChange={(e) => {
            onChange(patchFilters(filters, { to: e.target.value || undefined }))
          }}
        />
      </label>
    </fieldset>
  )
}
