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
  const [affected, setAffected] = useState(0)
  const [pending, startTransition] = useTransition()
  const set = (next: 'published' | 'closed', confirmed = false) => {
    startTransition(async () => {
      const r = await setOpportunityStatus(id, next, confirmed)
      setAffected(r.affectedPeople ?? 0)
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
        {status !== 'closed' && affected === 0 && (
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
      {affected > 0 && (
        <div className="flex max-w-sm flex-col items-start gap-2 rounded-xl bg-soft px-4 py-3 text-sm">
          <p role="alert">{t('closing.warning', { n: affected })}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                set('closed', true)
              }}
              className="btn btn-sm btn-secondary"
            >
              {t('closing.confirm')}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setAffected(0)
              }}
              className="btn btn-sm btn-ghost"
            >
              {t('closing.cancel')}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {t(`errors.${error}`)}
        </p>
      )}
    </div>
  )
}
