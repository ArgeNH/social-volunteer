'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'

import { interpretSearchAction } from './actions'
import {
  countPanelFilters,
  DEFAULT_RADIUS_KM,
  QUERY_MAX_LENGTH,
  SEARCH_LIMIT,
  parseSearchParams,
  patchFilters,
  searchCenter,
  toSearchParams,
  type SearchFilters,
  type SearchSort,
} from './filters'
import { FiltersForm } from './filters-form'
import type { InitialSearchData } from './initial-search'
import type { Interpretation } from './interpret'
import { clampPage, pageCount, pageOfRow, pageRows, parsePage, searchUrl } from './pages'
import { ResultCard } from './result-card'
import { ResultPages } from './result-pages'
import {
  listPlaces,
  searchOpportunities,
  type Place,
  type SearchResult,
} from './search-opportunities'
import { applySentence, widenSentence, type Removed } from './sentence-search'

import { Manito } from '@/components/manito'
import { CauseHand } from '@/components/cause-hand'
import { PageShell } from '@/components/page-shell'
import { useSession } from '@/features/auth/use-session'
import { FavoriteButton, useFavoriteIds } from '@/features/favorites/favorite-button'
import { backend } from '@/lib/backend/browser'
import { CAUSES } from '@/lib/causes'

type Status = 'loading' | 'ready' | 'error'

interface Answer {
  key: string
  rows: SearchResult[] | null
}

// Going back from a result paints the list at once, so the browser can restore the scroll. The
// page's own data is no use there: it belongs to the first address, before any filter.
let lastAnswer: Answer | null = null

function scrollToElement(id: string, block: ScrollLogicalPosition) {
  document.getElementById(id)?.scrollIntoView({
    block,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  })
}

export interface MapSlotProps {
  /** Every result, not only the page of the list. */
  results: SearchResult[]
  /** Nothing when a place is searched whole: the map shows every result instead of a radius. */
  center: { lat: number; lng: number } | undefined
  radiusKm: number
  /** The pin chosen on the map. */
  selectedId: string | null
  /** The pin of the card under the mouse or the focus. */
  highlightedId: string | null
  /** Nothing when an empty part of the map is chosen. */
  onSelect: (id: string | null) => void
}

export function SearchView({
  renderMap,
  title,
  notice,
  initial,
}: {
  renderMap?: (p: MapSlotProps) => ReactNode
  title: ReactNode
  notice: ReactNode
  initial?: InitialSearchData | undefined
}) {
  const t = useTranslations('search')
  const tc = useTranslations('causes')
  const locale = useLocale() as 'es' | 'en'
  const pathname = usePathname()
  const params = useSearchParams()
  // useSearchParams follows in a transition, which waits for the AI: show each choice at once.
  // Rewritten in the app's order: the host sorts the parameters, so the server sees another text.
  const [query, setQuery] = useOptimistic(
    toSearchParams(parseSearchParams(new URLSearchParams(params))).toString(),
  )
  // Apart from the query on purpose: another page is the same search.
  const [askedPage, setAskedPage] = useOptimistic(parsePage(params))
  const filters = useMemo(() => parseSearchParams(new URLSearchParams(query)), [query])
  // For answers that arrive later, such as the location or the AI: other filters may have changed.
  const latestFilters = useRef(filters)
  useEffect(() => {
    latestFilters.current = filters
  }, [filters])

  const [attempt, setAttempt] = useState(0)
  // The answer remembers which search it belongs to; any other search is still loading.
  const key = `${query}|${locale}|${String(attempt)}`
  const initialSearchKey =
    initial && initial.results !== null ? `${initial.query}|${locale}|0` : null
  const hydratedSearchKey = useRef<string | null>(initialSearchKey)
  const [answer, setAnswer] = useState<Answer | null>(() => {
    if (lastAnswer?.key === key) return lastAnswer
    return initialSearchKey && initial ? { key: initialSearchKey, rows: initial.results } : null
  })
  const status: Status = answer?.key !== key ? 'loading' : answer.rows === null ? 'error' : 'ready'
  const results = answer?.key === key ? (answer.rows ?? []) : []
  const page = clampPage(askedPage, results.length)
  const pages = pageCount(results.length)
  const hydratedPlacesLocale = useRef<string | null>(
    initial && initial.places !== null ? locale : null,
  )
  const [places, setPlaces] = useState<Place[]>(() => initial?.places ?? [])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  // Both belong to one search. Compared here, not in update(): links and history change it too.
  const [markedQuery, setMarkedQuery] = useState(query)
  if (markedQuery !== query) {
    setMarkedQuery(query)
    setSelectedId(null)
    setHighlightedId(null)
  }
  // A card that leaves the list never says the mouse or the focus left it.
  const [markedPage, setMarkedPage] = useState(page)
  if (markedPage !== page) {
    setMarkedPage(page)
    setHighlightedId(null)
  }
  const [geo, setGeo] = useState<'idle' | 'locating' | 'denied'>('idle')
  const [view, setView] = useState<'list' | 'map'>('list')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [queryDraft, setQueryDraft] = useState(filters.q ?? '')
  // The keywords of the search the box belongs to, whatever is being written in it.
  const boxKeywords = useRef(filters.q)
  const [queryTooLong, setQueryTooLong] = useState(false)
  const [simpleSearch, setSimpleSearch] = useState(false)
  // What the last sentence set: the next one replaces that, never the filters chosen by hand.
  const sentence = useRef<Interpretation | null>(null)
  // Belongs to one search: any later change of filters hides it.
  const [widened, setWidened] = useState<{ query: string; removed: Removed[] } | null>(null)
  const [interpreting, startInterpreting] = useTransition()
  const session = useSession().status
  const favoriteIds = useFavoriteIds(session)
  // Render the toggles once their state is known, so they never flip after showing.
  const favoritesReady = session === 'signedOut' || favoriteIds !== null

  const center = searchCenter(filters)

  const update = useCallback(
    (f: SearchFilters) => {
      // A location or an AI answer can arrive after leaving: never write over another page's address.
      if (window.location.pathname !== pathname) return
      boxKeywords.current = f.q
      const qs = toSearchParams(f).toString()
      startTransition(() => {
        setQuery(qs)
        setAskedPage(1)
        // Not router.replace: the results load here, and page requests that overlap can answer
        // out of order and reload an older address.
        window.history.replaceState(null, '', searchUrl(pathname, qs, 1))
      })
    },
    [pathname, setQuery, setAskedPage],
  )

  // Back and forward also wait for the AI in useSearchParams: show the entry they reach at once.
  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname !== pathname) return
      const reached = new URLSearchParams(window.location.search)
      const f = parseSearchParams(reached)
      startTransition(() => {
        setQuery(toSearchParams(f).toString())
        setAskedPage(parsePage(reached))
      })
      setSimpleSearch(false)
      // Only for other keywords: between pages of one search, what is being written stays.
      if (f.q !== boxKeywords.current) {
        boxKeywords.current = f.q
        setQueryDraft(f.q ?? '')
        setQueryTooLong(false)
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
    }
  }, [pathname, setQuery, setAskedPage])

  function openPage(next: number) {
    if (next === page) return
    startTransition(() => {
      setAskedPage(next)
      window.history.pushState(null, '', searchUrl(pathname, query, next))
    })
  }

  useEffect(() => {
    if (hydratedSearchKey.current === key) return
    hydratedSearchKey.current = null
    let live = true
    searchOpportunities(backend(locale), { ...filters, ...searchCenter(filters) }).then(
      (rows) => {
        if (!live) return
        lastAnswer = { key, rows }
        setAnswer(lastAnswer)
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
    if (hydratedPlacesLocale.current === locale) return
    hydratedPlacesLocale.current = null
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
          patchFilters(latestFilters.current, {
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

  const map = renderMap?.({
    results,
    center,
    radiusKm: filters.radiusKm,
    selectedId,
    highlightedId,
    onSelect: (id) => {
      const index = results.findIndex((r) => r.id === id)
      if (id === null || index < 0) {
        setSelectedId(null)
        return
      }
      // On phones the list is hidden behind the map: show it first, or there is nowhere to scroll.
      flushSync(() => {
        setSelectedId(id)
        setView('list')
        openPage(pageOfRow(index))
      })
      scrollToElement(`result-${id}`, 'nearest')
    },
  })

  return (
    <PageShell
      title={title}
      band={
        <div className="flex flex-col gap-4">
          <p className="max-w-prose text-sm">{notice}</p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={nearMe}
              disabled={geo === 'locating'}
              className="btn btn-secondary"
            >
              {geo === 'locating' ? t('locating') : t('nearMe')}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => {
                setQueryDraft('')
                setQueryTooLong(false)
                setSimpleSearch(false)
                sentence.current = null
                update({ radiusKm: DEFAULT_RADIUS_KM, mode: 'any' })
              }}
            >
              {t('clear')}
            </button>
          </div>
          <form
            className="flex flex-wrap items-stretch gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const q = queryDraft.trim()
              setSimpleSearch(false)
              if (q.length > QUERY_MAX_LENGTH) {
                setQueryTooLong(true)
                return
              }
              if (!q) {
                update(patchFilters(filters, { q: undefined }))
                return
              }
              startInterpreting(async () => {
                // Any failure, the action's or the network's, ends in a simple search, never an error page.
                const r = await interpretSearchAction(q).catch(() => ({ kind: 'simple' as const }))
                if (r.kind === 'tooLong') {
                  setQueryTooLong(true)
                } else if (r.kind === 'simple') {
                  setSimpleSearch(true)
                  const said: Interpretation = { mode: 'any', q }
                  update(applySentence(latestFilters.current, sentence.current, said))
                  sentence.current = said
                } else {
                  const before = latestFilters.current
                  const previous = sentence.current
                  const asked = applySentence(before, previous, r.filters)
                  sentence.current = r.filters
                  let wide = await widenSentence(asked, r, async (f) => {
                    const rows = await searchOpportunities(backend(locale), {
                      ...f,
                      ...searchCenter(f),
                    })
                    return rows.length
                  }).catch(() => ({ filters: asked, removed: [] }))
                  // Another filter was chosen meanwhile: keep it, and leave the sentence as asked.
                  if (latestFilters.current !== before)
                    wide = {
                      filters: applySentence(latestFilters.current, previous, r.filters),
                      removed: [],
                    }
                  setWidened({
                    query: toSearchParams(wide.filters).toString(),
                    removed: wide.removed,
                  })
                  update(wide.filters)
                  setQueryDraft(wide.filters.q ?? '')
                }
              })
            }}
          >
            <label className="sr-only" htmlFor="search-keyword">
              {t('queryLabel')}
            </label>
            <input
              id="search-keyword"
              type="search"
              value={queryDraft}
              onChange={(e) => {
                setQueryDraft(e.target.value)
                setQueryTooLong(false)
                setSimpleSearch(false)
              }}
              aria-invalid={queryTooLong}
              aria-describedby={queryTooLong ? 'search-keyword-error' : undefined}
              placeholder={t('queryPlaceholder')}
              className="field-input min-w-60 flex-[2_1_280px]"
            />
            <label className="sr-only" htmlFor="search-sort">
              {t('sort')}
            </label>
            <select
              id="search-sort"
              value={filters.sort ?? 'distance'}
              onChange={(e) => {
                const nextSort = e.target.value as SearchSort
                update(
                  patchFilters(filters, {
                    sort: nextSort === 'distance' ? undefined : nextSort,
                  }),
                )
              }}
              className="field-input min-w-44 flex-[0.7_1_180px]"
            >
              <option value="distance">{t('sortDistance')}</option>
              <option value="date">{t('sortDate')}</option>
            </select>
            <button type="submit" className="btn btn-primary h-12" disabled={interpreting}>
              {interpreting ? t('searchButtonPending') : t('searchButton')}
            </button>
            {queryTooLong && (
              <p
                id="search-keyword-error"
                role="alert"
                className="w-full rounded-xl bg-card px-3 py-2 text-sm"
              >
                {t('queryTooLong', { max: QUERY_MAX_LENGTH })}
              </p>
            )}
            {simpleSearch && (
              <p role="status" className="w-full rounded-xl bg-card px-3 py-2 text-sm">
                {t('simpleSearch')}
              </p>
            )}
          </form>
          {widened?.query === query && widened.removed.length > 0 && (
            <p role="status" className="rounded-xl bg-card px-3 py-2 text-sm">
              {t(`widened.${widened.removed.length > 1 ? 'both' : (widened.removed[0] ?? 'both')}`)}
            </p>
          )}
          {geo === 'denied' && (
            <p role="status" className="rounded-xl bg-card px-3 py-2 text-sm">
              {t('geoDenied')}
            </p>
          )}
          {/* On phones the row slides under faded edges. Its padding is wider than the fade plus
              the focus ring, so the first, the last and the focused chip stay out of it. */}
          <div
            role="group"
            aria-label={t('cause')}
            className="flex gap-2 max-sm:-mx-6 max-sm:-my-1.5 max-sm:scroll-pr-12 max-sm:scroll-pl-6 max-sm:overflow-x-auto max-sm:py-1.5 max-sm:pr-12 max-sm:pl-6 max-sm:[mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-40px),transparent)] max-sm:[scrollbar-width:none] sm:flex-wrap"
          >
            {([undefined, ...CAUSES] as const).map((c) => (
              <button
                key={c ?? 'all'}
                type="button"
                aria-pressed={filters.cause === c}
                onClick={() => {
                  update(patchFilters(filters, { cause: c }))
                }}
                // The browser leaves a chip that is partly in view where it is, under the fade.
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible'))
                    e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                }}
                className="inline-flex h-10 flex-none items-center gap-2 rounded-xl bg-card px-3.5 text-sm font-semibold aria-pressed:bg-foreground aria-pressed:text-background"
              >
                {c && <CauseHand cause={c} icon className="h-7 flex-none" />}
                {c ? tc(c) : t('anyCause')}
              </button>
            ))}
          </div>
          {/* Phones only: folded, so the first result shows without scrolling. */}
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="search-filters"
            onClick={() => {
              setFiltersOpen((open) => !open)
            }}
            className="btn btn-secondary self-start sm:hidden"
          >
            {t('filtersToggle', { count: countPanelFilters(filters) })}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={`size-4 ${filtersOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <div
            id="search-filters"
            className={`${filtersOpen ? '' : 'hidden'} leaf bg-card p-2 sm:block`}
          >
            <FiltersForm filters={filters} places={places} onChange={update} />
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-start">
        <section
          id="results"
          className="flex scroll-mt-4 flex-col gap-4"
          aria-labelledby="results-heading"
        >
          {/* One row over the ribbon: it fits the 72px overlap on phones too. */}
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-3 rounded-xl bg-card px-4 py-1">
            <h2 id="results-heading" tabIndex={-1} className="font-bold" aria-live="polite">
              {status === 'loading' ? t('loading') : t('results', { count: results.length })}
              {pages > 1 && (
                <span className="sr-only">, {t('pageOf', { page, count: pages })}</span>
              )}
            </h2>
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
                    className="h-10 rounded-xl bg-background px-4 text-sm font-semibold aria-pressed:bg-foreground aria-pressed:text-background"
                  >
                    {v === 'list' ? t('viewList') : t('viewMap')}
                  </button>
                ))}
              </div>
            )}
          </div>

          {results.length >= SEARCH_LIMIT && (
            <p role="status" className="rounded-xl bg-card px-4 py-2 text-sm">
              {t('limit', { count: SEARCH_LIMIT })}
            </p>
          )}

          <div className={view === 'map' ? 'hidden lg:block' : ''} aria-busy={status === 'loading'}>
            {status === 'loading' && (
              <ul className="flex flex-col gap-3" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <li key={i} className="h-32 animate-pulse leaf bg-current/10" />
                ))}
              </ul>
            )}
            {status === 'error' && (
              <div role="alert" className="panel flex flex-col items-start gap-3 p-6">
                <p>{t('error')}</p>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    setAttempt((a) => a + 1)
                  }}
                >
                  {t('retry')}
                </button>
              </div>
            )}
            {status === 'ready' && results.length === 0 && (
              <div className="panel flex flex-col items-start gap-3 p-6">
                <Manito pose="saluda" className="w-40" />
                <p>{t('empty')}</p>
                {center && filters.radiusKm < 25 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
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
                {pageRows(results, page).map((r) => (
                  <li key={r.id}>
                    <ResultCard
                      result={r}
                      selected={r.id === selectedId}
                      onHighlight={(on) => {
                        setHighlightedId((now) => (on ? r.id : now === r.id ? null : now))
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
            {pages > 1 && (
              <ResultPages
                page={page}
                count={pages}
                onOpen={(next) => {
                  flushSync(() => {
                    openPage(next)
                  })
                  document.getElementById('results-heading')?.focus({ preventScroll: true })
                  scrollToElement('results', 'start')
                }}
              />
            )}
          </div>
        </section>
        {map !== undefined && (
          <div
            className={`${view === 'map' ? '' : 'hidden'} overflow-hidden leaf lg:sticky lg:top-4 lg:block`}
          >
            {map}
          </div>
        )}
      </div>
    </PageShell>
  )
}
