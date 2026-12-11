'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { setOpportunityStatus } from './actions'

import { Link } from '@/i18n/navigation'
import type { Tables } from '@/lib/backend/types'

const btn =
  'rounded px-3 py-1.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flag disabled:opacity-60'

export function StatusButtons({ id, status }: Pick<Tables<'opportunities'>, 'id' | 'status'>) {
  const t = useTranslations('opportunityForm')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const set = (next: 'published' | 'closed') => {
    startTransition(async () => {
      const r = await setOpportunityStatus(id, next)
      setError(r.errors?.form ?? null)
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Link href={`/organizacion/oportunidades/${id}`} className={`${btn} border border-current`}>
          {t('edit')}
        </Link>
        {status !== 'published' && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              set('published')
            }}
            className={`${btn} bg-ink text-sun dark:bg-sun dark:text-ink`}
          >
            {t('publish')}
          </button>
        )}
        {status !== 'closed' && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              set('closed')
            }}
            className={`${btn} border border-current`}
          >
            {t('close')}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-flag">
          {t(`errors.${error}`)}
        </p>
      )}
    </div>
  )
}
