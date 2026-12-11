'use client'

import { useFormatter, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

import type { SearchResult } from './search-opportunities'

import { Link } from '@/i18n/navigation'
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
  const where =
    result.is_remote || result.distance_km === null
      ? t('remote')
      : t('distance', { km: format.number(result.distance_km, { maximumFractionDigits: 1 }) })
  return (
    <article
      id={`result-${result.id}`}
      onMouseEnter={onSelect}
      onFocus={onSelect}
      className={`rounded border-2 p-4 transition-colors ${selected ? 'border-indigo dark:border-sun' : 'border-current/15'}`}
    >
      <p className="flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wide">
        <span>{tc(result.cause)}</span>
        {result.is_sample && <span className="rounded bg-sun/40 px-1.5">{t('sample')}</span>}
        {result.source_url && (
          <span className="rounded bg-danger px-1.5 text-white dark:text-ink">
            {t('publicCall')}
          </span>
        )}
      </p>
      <h2 className="mt-1 text-lg font-bold leading-snug">
        <Link
          href={`/voluntariados/${result.id}`}
          className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-link"
        >
          {result.title}
        </Link>
      </h2>
      <p className="text-sm">{result.org_name}</p>
      <p className="mt-2 text-sm opacity-80">
        {where}
        {result.city && !result.is_remote ? ` · ${result.city}` : ''}
      </p>
      <p className="text-sm opacity-80">
        {t('next', {
          date: format.dateTime(new Date(result.next_session_at), {
            dateStyle: 'medium',
            ...(startsAtMidnight(result.next_session_at) ? {} : { timeStyle: 'short' }),
            timeZone: 'America/Bogota',
          }),
        })}
      </p>
      {action && <div className="mt-3">{action}</div>}
    </article>
  )
}
