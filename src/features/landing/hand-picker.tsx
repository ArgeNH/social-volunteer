'use client'

import { useFormatter, useTranslations } from 'next-intl'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

import { RAISED, REST, STILL } from './hand-frame'
import type { Hands } from './hands-scene'
import { causeSearchHref, type CauseRows } from './landing-data'
import animals from './stills/animals.webp'
import childrenElderly from './stills/children_elderly.webp'
import education from './stills/education.webp'
import emergencies from './stills/emergencies.webp'
import environment from './stills/environment.webp'
import equalityInclusion from './stills/equality_inclusion.webp'
import health from './stills/health.webp'
import hungerPoverty from './stills/hunger_poverty.webp'

import { InlineScript } from '@/components/inline-script'
import { MovingRibbon } from '@/components/ribbon/moving-ribbon'
import { pageIdle } from '@/components/page-idle'
import { resultLocationLabel } from '@/features/search/result-location'
import type { SearchResult } from '@/features/search/search-opportunities'
import { Link } from '@/i18n/navigation'
import { CAUSES, type Cause } from '@/lib/causes'
import { startsAtMidnight } from '@/lib/dates'

/**
 * Runs before the first paint: without it the carousel would show the first cause until hydration.
 * Same sums as `isCarousel` and `centreOf`.
 */
const centreScript = (index: number) =>
  `{const s=document.currentScript.previousElementSibling,a=s.children[${String(index)}];if(s.scrollWidth>s.clientWidth+4){s.scrollLeft=a.offsetLeft+a.offsetWidth/2-s.clientWidth/2;s.dataset.centred=''}}`

/** The 3D's first frame, drawn by scripts/hand-stills.ts. */
const STILLS = {
  environment,
  animals,
  education,
  health,
  hunger_poverty: hungerPoverty,
  equality_inclusion: equalityInclusion,
  children_elderly: childrenElderly,
  emergencies,
}
const REDUCED = '(prefers-reduced-motion: reduce)'

function Arrow({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Card({ row }: { row: SearchResult }) {
  const ts = useTranslations('search')
  const format = useFormatter()
  const where = resultLocationLabel(row, {
    remote: ts('remote'),
    severalCities: ts('severalCities'),
    distance: () => '', // the whole country: there is no centre to measure from
  })
  return (
    <li className="flex">
      <Link
        href={`/voluntariados/${row.id}`}
        className="lift leaf flex w-full flex-col gap-2 bg-card p-[26px]"
      >
        <span className="flex flex-wrap gap-1.5 text-sm font-bold">
          {where && <span className="rounded-lg bg-soft px-2.5 py-[3px]">{where}</span>}
          {row.source_url && (
            <span className="rounded-lg bg-foreground px-2.5 py-[3px] text-background">
              {ts('publicCall')}
            </span>
          )}
        </span>
        <h3 className="mt-2 text-[27px] leading-[1.08] font-extrabold">{row.title}</h3>
        <span>{row.org_name}</span>
        <span className="mt-auto pt-3 font-bold">
          {row.next_session_at === null
            ? ts('undated')
            : ts('next', {
                date: format.dateTime(new Date(row.next_session_at), {
                  dateStyle: 'medium',
                  ...(startsAtMidnight(row.next_session_at) ? {} : { timeStyle: 'short' }),
                  timeZone: 'America/Bogota',
                }),
              })}
        </span>
      </Link>
    </li>
  )
}

/**
 * Eight arms to pick a cause, and its opportunities below (DESIGN.md › Manos). On a phone the arms
 * are a carousel and the one in the middle is the chosen cause. Stills of the 3D come first; it
 * replaces them, and they stay without WebGL, with reduced motion, or if the 3D fails.
 */
export function HandPicker({ data, initial }: { data: CauseRows | null; initial: Cause }) {
  const t = useTranslations('landing')
  const tc = useTranslations('causes')
  const [cause, setCause] = useState(initial)
  const [ready, setReady] = useState(false)
  const layer = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const hands = useRef<Hands | null>(null)
  const chosen = useRef(CAUSES.indexOf(initial))
  // Where the arrows are heading: a second tap counts from there, not from the arm going by.
  const heading = useRef(CAUSES.indexOf(initial))
  const found = data?.[cause]

  /** Lifts the arm at once; the list below follows. */
  const lift = (index: number) => {
    chosen.current = index
    hands.current?.choose(index)
  }
  const isCarousel = (el: HTMLElement) => el.scrollWidth > el.clientWidth + 4
  const centreOf = (el: HTMLElement, index: number) => {
    const arm = el.children[index] as HTMLElement
    return arm.offsetLeft + arm.offsetWidth / 2 - el.clientWidth / 2
  }
  const pick = (index: number) => {
    const el = strip.current
    const next = CAUSES[index]
    if (!el || !next) return
    heading.current = index
    if (isCarousel(el)) {
      // Arriving there chooses it.
      el.scrollTo({
        left: centreOf(el, index),
        behavior: matchMedia(REDUCED).matches ? 'instant' : 'smooth',
      })
      return
    }
    lift(index)
    setCause(next)
  }

  useEffect(() => {
    const el = strip.current
    if (!el) return
    let width = 0
    let settled: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      // A change of size also scrolls: only a swipe chooses.
      if (!isCarousel(el) || el.clientWidth !== width) return
      let nearest = 0
      CAUSES.forEach((_, i) => {
        const off = (k: number) => Math.abs(centreOf(el, k) - el.scrollLeft)
        if (off(i) < off(nearest)) nearest = i
      })
      lift(nearest)
      clearTimeout(settled)
      settled = setTimeout(() => {
        heading.current = nearest
        const next = CAUSES[nearest]
        if (next) setCause(next)
      }, 120)
    }
    const resized = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      // Already centred by the script: if it moved since then, it was a swipe.
      const placed = width === 0 && el.dataset.centred !== undefined
      width = el.clientWidth
      if (placed) {
        onScroll()
        return
      }
      clearTimeout(settled)
      if (isCarousel(el)) el.scrollTo({ left: centreOf(el, chosen.current), behavior: 'instant' })
    })
    resized.observe(el)
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      clearTimeout(settled)
      resized.disconnect()
      el.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    const host = layer.current
    const el = strip.current
    const reduced = matchMedia(REDUCED)
    if (!host || !el || reduced.matches) return
    let stopped = false
    const stop = () => {
      stopped = true
      reduced.removeEventListener('change', stop)
      hands.current?.unmount()
      hands.current = null
      setReady(false)
    }
    const start = async () => {
      await pageIdle()
      if (stopped) return
      const { handGeometry, mountHands } = await import('./hands-scene')
      const skin = handGeometry()
      await pageIdle() // two short pauses instead of a long one

      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- stop() may run while it loads.
      if (stopped) return
      const cells = [...el.querySelectorAll<HTMLElement>('[data-hand]')]
      hands.current = mountHands(host, cells, chosen.current, skin, {
        onReady: () => {
          setReady(true)
        },
        onLost: stop,
      })
    }
    start().catch(stop) // no WebGL or no network: the stills stay
    reduced.addEventListener('change', stop)
    return stop
  }, [])

  const arrow =
    'grid size-12 flex-none place-items-center rounded-full bg-foreground text-background'
  return (
    <>
      <div className="relative overflow-clip">
        <MovingRibbon className="absolute! inset-x-0 top-2" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[78px] bg-soft" />
        <div ref={layer} aria-hidden className="arm-edge pointer-events-none absolute inset-0" />
        <div
          ref={strip}
          role="group"
          aria-label={t('causes')}
          className="arms"
          suppressHydrationWarning // data-centred
        >
          {CAUSES.map((c, i) => {
            const on = c === cause
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  pick(i)
                }}
                className="arm relative flex flex-col"
              >
                <span data-hand className="arm-hand relative block w-full">
                  <Image
                    src={STILLS[c]}
                    alt=""
                    unoptimized
                    loading="eager"
                    draggable={false}
                    className={`arm-still ${ready ? 'invisible' : ''}`}
                    style={{
                      transform: `translate(-50%, calc(${String(-STILL.bottom - (on ? RAISED : (REST[i] ?? RAISED)))} * var(--unit)))`,
                    }}
                  />
                </span>
                <span
                  className={`arm-label relative flex min-h-[78px] w-full items-center justify-center px-1 py-2 text-center leading-[1.1] font-bold ${on ? 'bg-accent text-on-accent' : 'bg-soft'}`}
                >
                  {tc(c)}
                </span>
              </button>
            )
          })}
        </div>
        <InlineScript html={centreScript(CAUSES.indexOf(initial))} />
      </div>

      <section className="pt-12 pb-[52px] md:pt-16 md:pb-20">
        <div className="wrap">
          <div className="mb-7 flex items-start gap-4">
            <h2
              aria-live="polite"
              className="flex-1 text-[clamp(32px,5vw,60px)] leading-[1.02] font-extrabold"
            >
              {found ? t('causeCount', { cause: tc(cause), count: found.total }) : tc(cause)}
            </h2>
            <div className="flex gap-2 md:hidden">
              <button
                type="button"
                className={arrow}
                aria-label={t('previousCause')}
                onClick={() => {
                  pick((heading.current + CAUSES.length - 1) % CAUSES.length)
                }}
              >
                <Arrow d="M15 5l-7 7 7 7" />
              </button>
              <button
                type="button"
                className={arrow}
                aria-label={t('nextCause')}
                onClick={() => {
                  pick((heading.current + 1) % CAUSES.length)
                }}
              >
                <Arrow d="M9 5l7 7-7 7" />
              </button>
            </div>
          </div>
          {found && found.total > 0 ? (
            <>
              <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-[18px]">
                {found.rows.map((row) => (
                  <Card key={row.id} row={row} />
                ))}
              </ul>
              <Link href={causeSearchHref(cause)} className="btn btn-secondary mt-7 h-[52px]">
                {t('seeAll')}
              </Link>
            </>
          ) : (
            <div className="leaf border-[3px] border-accent p-[clamp(24px,4vw,44px)]">
              <p className="mb-5 max-w-[46ch] text-[22px]">
                {t(found ? 'causeEmpty' : 'loadFailed')}
              </p>
              <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
                {found && (
                  <Link href="/perfil" className="btn btn-primary h-[52px]">
                    {t('turnOnDigest')}
                  </Link>
                )}
                <Link
                  href={causeSearchHref(cause)}
                  className={
                    found
                      ? 'inline-flex min-h-11 items-center font-bold underline underline-offset-[5px]'
                      : 'btn btn-primary h-[52px]'
                  }
                >
                  {t(found ? 'seeSamples' : 'primary')}
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  )
}
