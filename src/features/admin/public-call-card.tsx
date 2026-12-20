'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { reviewPublicCall } from './actions'

import type { Database } from '@/lib/backend/types'

type Call = Database['public']['Functions']['admin_public_calls']['Returns'][number]
/** The generated type marks every returned column non-null. */
export type PublicCallRow = Omit<Call, 'reviewed_on' | 'source_modified_on'> & {
  reviewed_on: string | null
  source_modified_on: string | null
}

export function PublicCallCard({ call }: { call: PublicCallRow }) {
  const t = useTranslations('admin')
  const format = useFormatter()
  const [failed, setFailed] = useState(false)
  const [closing, setClosing] = useState(false)
  const [pending, startTransition] = useTransition()
  const day = (d: string) => format.dateTime(new Date(d), { dateStyle: 'long', timeZone: 'UTC' })
  const review = (action: 'reviewed' | 'closed') => {
    startTransition(async () => {
      const { ok } = await reviewPublicCall(call.id, action)
      setFailed(!ok)
    })
  }

  return (
    <li className="sticker flex flex-col gap-3 p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-[1_1_280px]">
          <h2 className="text-2xl font-bold">{call.title}</h2>
          <p className="text-muted">{call.org_name}</p>
        </div>
        {!call.visible && (
          <span className="rounded-full bg-danger px-3 py-1 text-sm font-bold text-white dark:text-ink">
            {t('calls.hidden')}
          </span>
        )}
      </div>
      <p>
        {call.reviewed_on
          ? t('calls.reviewedOn', { date: day(call.reviewed_on) })
          : t('calls.neverReviewed')}
        {call.source_modified_on && (
          <> · {t('calls.sourceChanged', { date: day(call.source_modified_on) })}</>
        )}
      </p>
      <a
        href={call.source_url}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold break-all text-link underline"
      >
        {call.source_url}
      </a>
      {failed && (
        <p role="alert" className="text-sm text-danger">
          {t('error')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {closing ? (
          <>
            <p className="w-full text-sm">{t('calls.closeWarning')}</p>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                review('closed')
              }}
              className="btn btn-sm btn-danger"
            >
              {t('calls.confirmClose')}
            </button>
            <button
              type="button"
              onClick={() => {
                setClosing(false)
              }}
              className="btn btn-sm btn-ghost"
            >
              {t('cancel')}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                review('reviewed')
              }}
              className="btn btn-sm btn-primary"
            >
              {t('calls.markReviewed')}
            </button>
            <button
              type="button"
              onClick={() => {
                setClosing(true)
              }}
              className="btn btn-sm btn-secondary"
            >
              {t('calls.close')}
            </button>
          </>
        )}
      </div>
    </li>
  )
}
