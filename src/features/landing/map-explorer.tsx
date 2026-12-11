'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode, type SyntheticEvent } from 'react'

import { exploreQuery, type When } from './explore'
import { MAP, type MapPin } from './landing-data'

import { DEFAULT_RADIUS_KM } from '@/features/search/filters'
import { Link, useRouter } from '@/i18n/navigation'
import { CAUSE_COLORS, CAUSES, isCause, type Cause } from '@/lib/causes'

const RADII = [5, 10, 25, 50]
const WHENS: When[] = ['any', 'weekend', 'week', 'month']
const WHEN_KEY = {
  any: 'whenAny',
  weekend: 'whenWeekend',
  week: 'whenWeek',
  month: 'whenMonth',
} as const

// The selects draw no ring of their own (sun on white is invisible): the focused field shades instead.
const field =
  'flex min-w-0 flex-1 flex-col gap-0.5 rounded-full px-3.5 py-2.5 has-[select:focus-visible]:bg-[#dfe3ff] has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-[#1e2a78]'
const label = 'text-[13px] font-semibold text-[#4b5079]'
const select = 'min-w-0 truncate bg-transparent text-base font-medium outline-none'

/** "Explore on the map": cause pills dim the other pins; the three-part search opens /buscar. */
export function MapExplorer({
  pins,
  mapSrc,
  call,
  mascot,
}: {
  pins: MapPin[]
  mapSrc: string | null
  call: { id: string; title: string; org_name: string; cause: Cause } | null
  mascot: ReactNode
}) {
  const t = useTranslations('landing')
  const ts = useTranslations('search')
  const tc = useTranslations('causes')
  const router = useRouter()
  const [cause, setCause] = useState<Cause | undefined>()
  const [radiusKm, setRadiusKm] = useState(DEFAULT_RADIUS_KM)
  const [when, setWhen] = useState<When>('any')

  function search(e: SyntheticEvent) {
    e.preventDefault()
    router.push(`/buscar?${exploreQuery({ cause, radiusKm, when }, new Date())}`)
  }

  return (
    <>
      <div className="flex min-w-0 flex-[1_1_560px] flex-col gap-6">
        <h2
          style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(36px, 5vw, 56px)' }}
          className="leading-[1.04] font-extrabold tracking-[-0.03em]"
        >
          {t('mapTitle')}
        </h2>
        <p className="max-w-[32em] text-lg leading-[1.55] text-white/85 md:text-[19px]">
          {t('mapLead')}
        </p>
        <form
          role="search"
          onSubmit={search}
          className="flex flex-col gap-1 rounded-3xl bg-white p-2 text-ink [color-scheme:light] md:flex-row md:items-center md:rounded-full md:shadow-[0_18px_40px_rgba(8,12,40,0.3)]"
        >
          <label className={field}>
            <span className={label}>{t('mapWhat')}</span>
            <select
              className={select}
              value={cause ?? ''}
              onChange={(e) => {
                setCause(isCause(e.target.value) ? e.target.value : undefined)
              }}
            >
              <option value="">{ts('anyCause')}</option>
              {CAUSES.map((c) => (
                <option key={c} value={c}>
                  {tc(c)}
                </option>
              ))}
            </select>
          </label>
          <span aria-hidden className="hidden h-9 w-px bg-[#e2e4f0] md:block" />
          <label className={field}>
            <span className={label}>{t('mapWhere')}</span>
            <select
              className={select}
              value={radiusKm}
              onChange={(e) => {
                setRadiusKm(Number(e.target.value))
              }}
            >
              {RADII.map((km) => (
                <option key={km} value={km}>
                  {t('mapRadius', { km })}
                </option>
              ))}
            </select>
          </label>
          <span aria-hidden className="hidden h-9 w-px bg-[#e2e4f0] md:block" />
          <label className={field}>
            <span className={label}>{t('mapWhen')}</span>
            <select
              className={select}
              value={when}
              onChange={(e) => {
                setWhen(e.target.value as When)
              }}
            >
              {WHENS.map((w) => (
                <option key={w} value={w}>
                  {t(WHEN_KEY[w])}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            aria-label={t('mapSearch')}
            className="btn btn-sun h-[58px] gap-2 border-2 md:w-[58px] md:flex-none md:p-0"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <span aria-hidden className="md:hidden">
              {t('mapSearch')}
            </span>
          </button>
        </form>
        <div role="group" aria-label={t('mapCauses')} className="flex flex-wrap gap-2">
          {CAUSES.map((c) => {
            const on = cause === c
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setCause(on ? undefined : c)
                }}
                className={`inline-flex h-10 items-center gap-2 rounded-full border-2 px-3.5 text-sm font-semibold ${on ? 'border-white bg-white text-ink' : 'border-white/20 bg-white/10 text-white'}`}
              >
                <span
                  aria-hidden
                  className="size-2.5 rounded-full shadow-[0_0_0_2px_#ffffff]"
                  style={{ background: CAUSE_COLORS[c] }}
                />
                {tc(c)}
              </button>
            )
          })}
        </div>
      </div>

      <div className="relative min-w-0 flex-[1_1_400px] pt-9">
        <div className="absolute -top-10 right-[-6px] z-[2] w-[100px] md:w-[140px]">{mascot}</div>
        <div className="relative h-80 overflow-hidden rounded-[28px] border-2 border-ink bg-[#eef0f6] text-ink shadow-[8px_8px_0_#ffd21f] md:h-[460px]">
          {/* The cover box keeps the image's ratio so the pins projected in its pixels stay on their streets. */}
          <div aria-hidden className="absolute inset-0 overflow-hidden [container-type:size]">
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{
                width: `max(100cqw, 100cqh * ${String(MAP.width / MAP.height)})`,
                aspectRatio: `${String(MAP.width)} / ${String(MAP.height)}`,
              }}
            >
              {mapSrc && (
                // eslint-disable-next-line @next/next/no-img-element -- external static map; next/image would proxy the key
                <img
                  src={mapSrc}
                  alt=""
                  width={MAP.width}
                  height={MAP.height}
                  className="size-full"
                />
              )}
              <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
                <circle
                  cx="50"
                  cy="50"
                  r="34"
                  fill="rgba(30,42,120,0.06)"
                  stroke="#1e2a78"
                  strokeWidth="0.4"
                  strokeDasharray="1.2 1.4"
                />
              </svg>
              {/* The centre goes under the pins: rows placed at the centre stay visible. */}
              <span className="absolute top-1/2 left-1/2 size-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-[#3346c9]" />
              {pins.map((p) => (
                <span
                  key={p.id}
                  className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white transition-opacity duration-200 motion-reduce:transition-none"
                  style={{
                    left: `${String(p.x)}%`,
                    top: `${String(p.y)}%`,
                    background: CAUSE_COLORS[p.cause],
                    opacity: cause && p.cause !== cause ? 0.18 : 1,
                  }}
                />
              ))}
            </div>
          </div>
          {call && (
            <Link
              href={`/voluntariados/${call.id}`}
              className="absolute inset-x-4 bottom-4 flex flex-col gap-1.5 rounded-[20px] border-2 border-ink bg-white px-4 py-3.5 text-ink"
            >
              <span className="flex flex-wrap items-center gap-2 text-[13px] font-semibold">
                <span style={{ color: CAUSE_COLORS[call.cause] }}>{tc(call.cause)}</span>
                {/* The card stays white in dark mode, so the light danger red, fixed. */}
                <span className="rounded-full bg-[#d52b1e] px-[9px] py-0.5 text-white">
                  {ts('publicCall')}
                </span>
              </span>
              <span
                style={{ fontFamily: 'var(--font-display)' }}
                className="line-clamp-2 text-[19px] leading-[1.2] font-bold"
              >
                {call.title}
              </span>
              <span className="truncate text-sm text-[#4b5079]">{call.org_name}</span>
            </Link>
          )}
        </div>
      </div>
    </>
  )
}
