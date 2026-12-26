'use client'

import { useLocale, useTranslations } from 'next-intl'

import { patchFilters, type SearchFilters, type SearchMode } from './filters'
import type { Place } from './search-opportunities'

const RADII = [1, 2, 5, 10, 25, 50, 100] as const
const DAYS = [1, 2, 3, 4, 5, 6, 0] as const // the week starts on Monday in Colombia
const MODES: SearchMode[] = ['any', 'onsite', 'remote']

const placeKey = (p: { country?: string | null; region?: string | null; city?: string | null }) =>
  [p.country ?? '', p.region ?? '', p.city ?? ''].join('|')
// The home's lists cover the whole country.
const COUNTRY = placeKey({ country: 'CO' })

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
  const locale = useLocale()
  const dayName = (d: number, weekday: 'short' | 'long') =>
    new Intl.DateTimeFormat(locale, { weekday, timeZone: 'UTC' }).format(
      new Date(Date.UTC(2024, 0, 7 + d)), // 2024-01-07 is a Sunday
    )
  // Borderless inside the white pill (DESIGN.md › Buscar): the pill is the field's frame.
  const field = 'w-full min-w-0 rounded-lg bg-transparent py-1 text-base font-medium'
  const label =
    'flex min-w-0 flex-col gap-0.5 rounded-2xl px-3.5 py-2 text-[13px] font-semibold text-muted'
  const radii = RADII.includes(filters.radiusKm as (typeof RADII)[number])
    ? RADII
    : [...RADII, filters.radiusKm].sort((a, b) => a - b)
  const currentPlace = filters.city || filters.country ? placeKey(filters) : ''
  return (
    <fieldset className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-5">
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
        {t('place')}
        <select
          className={field}
          value={currentPlace}
          onChange={(e) => {
            const p =
              e.target.value === COUNTRY
                ? { country: 'CO', region: null, city: null }
                : places.find((x) => placeKey(x) === e.target.value)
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
          <option value={COUNTRY}>{t('wholeCountry')}</option>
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
      <div
        role="group"
        aria-label={t('weekdays')}
        className="col-span-full flex flex-wrap items-center gap-2 px-3.5 py-2"
      >
        <span aria-hidden className="text-[13px] font-semibold text-muted">
          {t('weekdays')}
        </span>
        {DAYS.map((d) => {
          const on = filters.weekdays?.includes(d) ?? false
          return (
            <button
              key={d}
              type="button"
              aria-pressed={on}
              aria-label={dayName(d, 'long')}
              onClick={() => {
                const rest = (filters.weekdays ?? []).filter((x) => x !== d)
                const next = on ? rest : [...rest, d].sort()
                onChange(patchFilters(filters, { weekdays: next.length > 0 ? next : undefined }))
              }}
              className="h-10 rounded-xl border-2 border-foreground/20 px-3 text-sm font-semibold aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {dayName(d, 'short')}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
