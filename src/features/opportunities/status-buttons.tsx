'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { setOpportunityStatus } from './actions'

import { Link } from '@/i18n/navigation'
import type { Tables } from '@/lib/backend/types'

export function StatusButtons({
  id,
  status,
  hidden = false,
}: Pick<Tables<'opportunities'>, 'id' | 'status'> & { hidden?: boolean }) {
  const t = useTranslations('opportunityForm')
  const to = useTranslations('organization')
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
      <div className="flex flex-wrap items-center gap-2">
        {status === 'published' && (
          <Link href={`/voluntariados/${id}`} className="btn btn-sm btn-ghost">
            {to('viewPublic')} ↗
          </Link>
        )}
        <Link href={`/organizacion/oportunidades/${id}`} className="btn btn-sm btn-secondary">
          {t('edit')}
        </Link>
        {status !== 'published' && !hidden && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              set('published')
            }}
            className="btn btn-sm btn-primary"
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
            className="btn btn-sm btn-ghost"
          >
            {t('close')}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {t(`errors.${error}`)}
        </p>
      )}
    </div>
  )
}
