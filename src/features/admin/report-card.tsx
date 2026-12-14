'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { resolveReports } from './actions'

import { Link } from '@/i18n/navigation'
import type { Database } from '@/lib/backend/types'

type Group = Database['public']['Functions']['admin_open_reports']['Returns'][number]

export function ReportCard({ group }: { group: Group }) {
  const t = useTranslations('admin')
  const tr = useTranslations('reports')
  const [failed, setFailed] = useState(false)
  const [pending, startTransition] = useTransition()
  const resolve = (action: 'dismiss' | 'hide') => {
    startTransition(async () => {
      const { ok } = await resolveReports(group.target_type, group.target_id, action)
      setFailed(!ok)
    })
  }

  return (
    <li className="sticker flex flex-col gap-3 p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-2xl font-bold">
          {group.target_type === 'opportunity' ? (
            <Link href={`/voluntariados/${group.target_id}`} className="underline">
              {group.title}
            </Link>
          ) : (
            t('reports.review')
          )}
        </h2>
        <span className="rounded-full bg-danger px-3 py-1 text-sm font-bold text-white dark:text-ink">
          {t('reports.count', { n: group.count })}
        </span>
      </div>
      <p className="flex flex-wrap gap-2">
        {group.reasons.map((r) => (
          <span key={r} className="rounded-full bg-soft px-3 py-1 text-sm font-semibold">
            {tr(`reasons.${r}`)}
          </span>
        ))}
      </p>
      {group.details.length > 0 && (
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          {group.details.map((d, i) => (
            <li key={i} className="whitespace-pre-line">
              {d}
            </li>
          ))}
        </ul>
      )}
      {failed && (
        <p role="alert" className="text-sm text-danger">
          {t('error')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            resolve('dismiss')
          }}
          className="btn btn-sm btn-secondary"
        >
          {t('reports.dismiss')}
        </button>
        {group.target_type === 'opportunity' && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              resolve('hide')
            }}
            className="btn btn-sm btn-danger"
          >
            {t('reports.hide')}
          </button>
        )}
      </div>
    </li>
  )
}
