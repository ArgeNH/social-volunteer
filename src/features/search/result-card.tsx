'use client'

import { useFormatter, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { resultLocationLabel } from './result-location'
import type { SearchResult } from './search-opportunities'

import { CauseHand } from '@/components/cause-hand'
import { Link } from '@/i18n/navigation'
import { startsAtMidnight } from '@/lib/dates'

export function ResultCard({
  result,
  selected,
  onHighlight,
  action,
}: {
  result: SearchResult
  selected: boolean
  /** The mouse or the focus entered the card, or left it. */
  onHighlight: (on: boolean) => void
  action?: ReactNode
}) {
  const t = useTranslations('search')
  const tc = useTranslations('causes')
  const format = useFormatter()
  const where = resultLocationLabel(result, {
    remote: t('remote'),
    severalCities: t('severalCities'),
    distance: (km) => t('distance', { km: format.number(km, { maximumFractionDigits: 1 }) }),
  })
  return (
    <article
      id={`result-${result.id}`}
      aria-current={selected || undefined}
      onMouseEnter={() => {
        onHighlight(true)
      }}
      onMouseLeave={() => {
        onHighlight(false)
      }}
      onFocus={() => {
        onHighlight(true)
      }}
      onBlur={() => {
        onHighlight(false)
      }}
      className={`overflow-hidden leaf border-2 bg-card transition-colors ${selected ? 'border-foreground' : 'border-transparent'}`}
    >
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-soft px-4 py-2 text-sm font-semibold">
        <span>{tc(result.cause)}</span>
        {where && <span className="text-muted">{where}</span>}
      </p>
      <div className="relative flex flex-col gap-1 p-4 pr-24">
        <span className="absolute right-4 bottom-0 h-[104px] w-16 overflow-hidden">
          <CauseHand cause={result.cause} className="w-full" />
        </span>
        {(result.is_sample || result.source_url) && (
          <p className="flex flex-wrap gap-2 text-[13px] font-semibold">
            {result.is_sample && (
              <span className="rounded-lg bg-sun px-2 py-0.5 text-ink">{t('sample')}</span>
            )}
            {result.source_url && (
              <span className="rounded-lg bg-foreground px-2 py-0.5 text-background">
                {t('publicCall')}
              </span>
            )}
          </p>
        )}
        <h2 className="text-[22px] font-bold leading-tight">
          <Link href={`/voluntariados/${result.id}`} className="underline-offset-2 hover:underline">
            {result.title}
          </Link>
        </h2>
        <p className="text-sm text-muted">
          {result.org_name}
          {' · '}
          {result.next_session_at === null
            ? t('undated')
            : t('next', {
                date: format.dateTime(new Date(result.next_session_at), {
                  dateStyle: 'medium',
                  ...(startsAtMidnight(result.next_session_at) ? {} : { timeStyle: 'short' }),
                  timeZone: 'America/Bogota',
                }),
              })}
        </p>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </article>
  )
}
