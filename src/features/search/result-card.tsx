'use client'

import { useFormatter, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import { resultLocationLabel } from './result-location'
import type { SearchResult } from './search-opportunities'

import { Link } from '@/i18n/navigation'
import { CAUSE_COLORS } from '@/lib/causes'
import { startsAtMidnight } from '@/lib/dates'

export function ResultCard({
  result,
  selected,
  onSelect,
  action,
}: {
  result: SearchResult
  selected: boolean
  onSelect: () => void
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
      onMouseEnter={onSelect}
      onFocus={onSelect}
      className={`overflow-hidden rounded-[20px] border-2 bg-card transition-[border-color,box-shadow] ${selected ? 'border-foreground shadow-[5px_5px_0_var(--foreground)]' : 'border-current/15'}`}
    >
      <p
        className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm font-semibold"
        style={{
          backgroundColor: `color-mix(in srgb, ${CAUSE_COLORS[result.cause]} 14%, var(--card))`,
        }}
      >
        <span>{tc(result.cause)}</span>
        {where && <span className="text-muted">{where}</span>}
      </p>
      <div className="flex flex-col gap-1 p-4">
        {(result.is_sample || result.source_url) && (
          <p className="flex flex-wrap gap-2 text-xs font-semibold">
            {result.is_sample && (
              <span className="rounded-full bg-sun px-2 py-0.5 text-ink">{t('sample')}</span>
            )}
            {result.source_url && (
              <span className="rounded-full bg-danger px-2 py-0.5 text-white dark:text-ink">
                {t('publicCall')}
              </span>
            )}
          </p>
        )}
        <h2 className="text-[22px] font-bold leading-tight">
          <Link
            href={`/voluntariados/${result.id}`}
            className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-link"
          >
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
