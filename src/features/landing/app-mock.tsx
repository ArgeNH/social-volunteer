import { getTranslations } from 'next-intl/server'

import { projectPin } from './landing-data'

import { DEFAULT_CENTER } from '@/features/search/filters'
import type { SearchResult } from '@/features/search/search-opportunities'
import type { Locale } from '@/i18n/routing'
import { CAUSE_COLORS } from '@/lib/causes'
import { publicEnv } from '@/lib/env'

// The map image's own size: the panel keeps this ratio so the projected pins stay on their streets.
const MAP = { width: 880, height: 540 }
const ZOOM = 12

/** The search as a picture: real results beside the static map with their pins. Not interactive. */
export async function AppMock({
  locale,
  preview,
  pins,
}: {
  locale: Locale
  preview: SearchResult[]
  pins: SearchResult[]
}) {
  const t = await getTranslations({ locale, namespace: 'landing' })
  const ts = await getTranslations({ locale, namespace: 'search' })
  const tc = await getTranslations({ locale, namespace: 'causes' })
  const key = publicEnv.LOCATION_API_KEY
  const map = key
    ? `https://maps.geo.us-east-2.amazonaws.com/v2/static/map?style=Standard&width=${String(MAP.width)}&height=${String(MAP.height)}&zoom=${String(ZOOM)}&center=${String(DEFAULT_CENTER.lng)},${String(DEFAULT_CENTER.lat)}&key=${encodeURIComponent(key)}`
    : null
  const dots = pins
    .filter((r) => r.lat !== null && r.lng !== null)
    .map((r) => ({
      id: r.id,
      color: CAUSE_COLORS[r.cause],
      ...projectPin(DEFAULT_CENTER, ZOOM, MAP, { lat: r.lat ?? 0, lng: r.lng ?? 0 }),
    }))
    .filter((d) => d.x > 8 && d.x < MAP.width - 8 && d.y > 8 && d.y < MAP.height - 8)
  const km = (n: number | null) =>
    n === null
      ? ts('remote')
      : ts('distance', { km: n.toLocaleString(locale, { maximumFractionDigits: 1 }) })

  return (
    <div
      role="img"
      data-ui
      aria-label={t('mockLabel', { n: preview.length })}
      className="flex h-full flex-col overflow-hidden rounded-[20px] border border-current/12 bg-background text-foreground"
    >
      <div
        aria-hidden
        className="flex items-center gap-3 border-b border-current/12 px-4 py-3 text-sm"
      >
        <span className="rounded-lg border border-current/15 px-3 py-1.5">{t('mockSearch')}</span>
        <span className="hidden rounded-lg bg-current/5 px-3 py-1.5 sm:inline">
          {ts('anyCause')}
        </span>
        <span className="ml-auto hidden opacity-70 sm:inline">
          {ts('results', { count: pins.length })}
        </span>
      </div>
      <div aria-hidden className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,9fr)]">
        <ul className="hidden flex-col divide-y divide-current/10 lg:flex">
          {preview.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 px-5 py-4">
              <span className="flex items-center gap-2 text-[13px] font-medium">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: CAUSE_COLORS[r.cause] }}
                />
                {tc(r.cause)}
              </span>
              <span
                style={{ fontFamily: 'var(--font-display)' }}
                className="text-lg leading-snug font-medium"
              >
                {r.title}
              </span>
              <span className="text-sm opacity-75">
                {r.org_name} · {km(r.distance_km)}
              </span>
            </li>
          ))}
        </ul>
        {/* The panel covers itself with the map: the inner box keeps the image's ratio, so the pins
            projected in its own pixels stay on their streets however the panel is cropped. */}
        <div className="relative min-h-60 overflow-hidden bg-current/5 [container-type:size]">
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{
              width: `max(100cqw, 100cqh * ${String(MAP.width / MAP.height)})`,
              aspectRatio: `${String(MAP.width)} / ${String(MAP.height)}`,
            }}
          >
            {map && (
              // eslint-disable-next-line @next/next/no-img-element -- external static map; next/image would proxy the key
              <img src={map} alt="" width={MAP.width} height={MAP.height} className="size-full" />
            )}
            {dots.map((d) => (
              <span
                key={d.id}
                className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
                style={{
                  left: `${String((d.x / MAP.width) * 100)}%`,
                  top: `${String((d.y / MAP.height) * 100)}%`,
                  background: d.color,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
