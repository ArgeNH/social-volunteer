'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import {
  DEFAULT_CENTER,
  parseSearchParams,
  patchFilters,
  searchCenter,
  toSearchParams,
  type SearchFilters,
} from './filters'
import { FiltersForm } from './filters-form'
import { ResultCard } from './result-card'
import {
  listPlaces,
  searchOpportunities,
  type Place,
  type SearchResult,
} from './search-opportunities'

import { Manito } from '@/components/manito'
import { useSession } from '@/features/auth/use-session'
import { FavoriteButton, useFavoriteIds } from '@/features/favorites/favorite-button'
import { backend } from '@/lib/backend/browser'
import { CAUSES } from '@/lib/causes'

type Status = 'loading' | 'ready' | 'error'

export interface MapSlotProps {
  results: SearchResult[]
  center: { lat: number; lng: number }
  radiusKm: number
  selectedId: string | null
  onSelect: (id: string) => void
}

export function SearchView({ renderMap }: { renderMap?: (p: MapSlotProps) => ReactNode }) {
  const t = useTranslations('search')
  const tc = useTranslations('causes')
  const locale = useLocale() as 'es' | 'en'
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const query = params.toString()
  const filters = useMemo(() => parseSearchParams(new URLSearchParams(query)), [query])

  const [attempt, setAttempt] = useState(0)
  // The answer remembers which search it belongs to; any other search is still loading.
  const key = `${query}|${locale}|${String(attempt)}`
  const [answer, setAnswer] = useState<{ key: string; rows: SearchResult[] | null } | null>(null)
  const status: Status = answer?.key !== key ? 'loading' : answer.rows === null ? 'error' : 'ready'
  const results = answer?.key === key ? (answer.rows ?? []) : []
  const [places, setPlaces] = useState<Place[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [geo, setGeo] = useState<'idle' | 'locating' | 'denied'>('idle')
  const [view, setView] = useState<'list' | 'map'>('list')
  const session = useSession().status
  const favoriteIds = useFavoriteIds(session)
  // Render the toggles once their state is known, so they never flip after showing.
  const favoritesReady = session === 'signedOut' || favoriteIds !== null

  const center = {
    lat: filters.lat ?? DEFAULT_CENTER.lat,
    lng: filters.lng ?? DEFAULT_CENTER.lng,
  }

  const update = useCallback(
    (f: SearchFilters) => {
      const qs = toSearchParams(f).toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [router, pathname],
  )

  useEffect(() => {
    let live = true
    searchOpportunities(backend(locale), { ...filters, ...searchCenter(filters) }).then(
      (rows) => {
        if (live) setAnswer({ key, rows })
      },
      () => {
        if (live) setAnswer({ key, rows: null })
      },
    )
    return () => {
      live = false
    }
  }, [filters, locale, key])

  useEffect(() => {
    listPlaces(backend(locale)).then(setPlaces, () => {
      setPlaces([])
    })
  }, [locale])

  function nearMe() {
    if (!('geolocation' in navigator)) {
      setGeo('denied')
      return
    }
    setGeo('locating')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setGeo('idle')
        const round = (n: number) => Math.round(n * 10_000) / 10_000
        update(
          patchFilters(filters, {
            lat: round(coords.latitude),
            lng: round(coords.longitude),
            country: undefined,
            region: undefined,
            city: undefined,
          }),
        )
      },
      () => {
        setGeo('denied')
      },
      { timeout: 10_000, maximumAge: 300_000 },
    )
  }

  const select = (id: string) => {
    setSelectedId(id)
  }
  const map = renderMap?.({
    results,
    center,
    radiusKm: filters.radiusKm,
    selectedId,
    onSelect: (id) => {
      setSelectedId(id)
      setView('list')
      document
        .getElementById(`result-${id}`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    },
  })

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-start">
      <section className="flex flex-col gap-4" aria-labelledby="results-heading">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={nearMe}
            disabled={geo === 'locating'}
            className="btn btn-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link disabled:opacity-60"
          >
            {geo === 'locating' ? t('locating') : t('nearMe')}
          </button>
          <button
            type="button"
            className="text-sm underline"
            onClick={() => {
              update({ radiusKm: filters.radiusKm, mode: 'any' })
            }}
          >
            {t('clear')}
          </button>
        </div>
        {geo === 'denied' && (
          <p
            role="status"
            className="rounded border-l-4 border-danger bg-danger/10 px-3 py-2 text-sm"
          >
            {t('geoDenied')}
          </p>
        )}
        <div
          role="group"
          aria-label={t('cause')}
          className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0"
        >
          {([undefined, ...CAUSES] as const).map((c) => (
            <button
              key={c ?? 'all'}
              type="button"
              aria-pressed={filters.cause === c}
              onClick={() => {
                update(patchFilters(filters, { cause: c }))
              }}
              className="h-10 flex-none rounded-full border-2 border-current/15 px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {c ? tc(c) : t('anyCause')}
            </button>
          ))}
        </div>
        <FiltersForm filters={filters} places={places} onChange={update} />

        {map !== undefined && (
          <div role="group" aria-label={t('views')} className="flex gap-2 lg:hidden">
            {(['list', 'map'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => {
                  setView(v)
                }}
                className="h-10 rounded-full border-2 border-current/15 px-4 text-sm font-semibold aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
              >
                {v === 'list' ? t('viewList') : t('viewMap')}
              </button>
            ))}
          </div>
        )}

        <div className={view === 'map' ? 'hidden lg:block' : ''} aria-busy={status === 'loading'}>
          <h2 id="results-heading" className="mb-2 font-bold" aria-live="polite">
            {status === 'loading' ? t('loading') : t('results', { count: results.length })}
          </h2>
          {status === 'loading' && (
            <ul className="flex flex-col gap-3" aria-hidden>
              {[0, 1, 2].map((i) => (
                <li key={i} className="h-32 animate-pulse rounded-[20px] bg-current/10" />
              ))}
            </ul>
          )}
          {status === 'error' && (
            <div role="alert" className="flex flex-col items-start gap-2">
              <p>{t('error')}</p>
              <button
                type="button"
                className="underline"
                onClick={() => {
                  setAttempt((a) => a + 1)
                }}
              >
                {t('retry')}
              </button>
            </div>
          )}
          {status === 'ready' && results.length === 0 && (
            <div className="flex flex-col items-start gap-2">
              <Manito pose="saluda" className="w-40" />
              <p>{t('empty')}</p>
              {filters.radiusKm < 25 && (
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    update(patchFilters(filters, { radiusKm: 25 }))
                  }}
                >
                  {t('widen')}
                </button>
              )}
            </div>
          )}
          {status === 'ready' && results.length > 0 && (
            <ul className="flex flex-col gap-3">
              {results.map((r) => (
                <li key={r.id}>
                  <ResultCard
                    result={r}
                    selected={r.id === selectedId}
                    onSelect={() => {
                      select(r.id)
                    }}
                    action={
                      favoritesReady && (
                        <FavoriteButton
                          opportunityId={r.id}
                          initial={favoriteIds?.has(r.id) ?? false}
                          signedIn={session === 'signedIn'}
                        />
                      )
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      {map !== undefined && (
        <div className={`${view === 'map' ? '' : 'hidden'} lg:sticky lg:top-4 lg:block`}>{map}</div>
      )}
    </div>
  )
}
