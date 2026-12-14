'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { decideApplication } from './actions'

import type { Enums } from '@/lib/backend/types'

export interface OrgApplication {
  id: string
  status: Enums<'application_status'>
  when: string
  opportunity: string
  name: string
  // The generated types say string, but these come back null (no message, not approved yet).
  message: string | null
  email: string | null
}

type Filter = 'pending' | 'approved' | 'history'

/** Pending applications with approve/reject, approved ones with email, and history. */
export function OrgApplications({ rows }: { rows: OrgApplication[] }) {
  const t = useTranslations('applications')
  const ta = useTranslations('apply')
  const [error, setError] = useState<{ id: string; key: 'no_spots' | 'unknown' } | null>(null)
  const [pending, startTransition] = useTransition()

  const pendingRows = rows.filter((r) => r.status === 'pending')
  const approvedRows = rows.filter((r) => r.status === 'approved')
  const historyRows = rows.filter((r) => r.status === 'rejected' || r.status === 'cancelled')

  const defaultFilter: Filter =
    pendingRows.length > 0 ? 'pending' : approvedRows.length > 0 ? 'approved' : 'history'
  const [filter, setFilter] = useState<Filter>(defaultFilter)

  const decide = (id: string, decision: 'approved' | 'rejected') => {
    setError(null)
    startTransition(async () => {
      const r = await decideApplication(id, decision)
      if (!r.ok) setError({ id, key: r.error ?? 'unknown' })
    })
  }

  if (rows.length === 0) return <p className="text-muted">{t('none')}</p>

  const visible =
    filter === 'pending' ? pendingRows : filter === 'approved' ? approvedRows : historyRows

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: 'pending', label: t('pending'), count: pendingRows.length },
    { id: 'approved', label: t('approved'), count: approvedRows.length },
    { id: 'history', label: t('history'), count: historyRows.length },
  ]

  const badge = (status: OrgApplication['status']) =>
    status === 'approved'
      ? 'bg-[#1b7f3b] text-white'
      : status === 'pending'
        ? 'bg-sun text-ink'
        : 'bg-soft text-foreground'

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={t('title')}>
          {filters.map((f) => {
            const active = filter === f.id
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFilter(f.id)
                }}
                className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
              >
                <span>{f.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${active ? 'bg-sun text-ink' : 'bg-soft text-foreground'}`}
                >
                  {f.count}
                </span>
              </button>
            )
          })}
        </div>
        <p className="text-xs text-muted">{t('emailPrivacyHint')}</p>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-foreground/15 bg-background/60 p-5 text-muted">
          {t('none')}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((r) => (
            <li
              key={r.id}
              className="flex flex-col gap-3 rounded-2xl border border-foreground/15 bg-background/60 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div id={`app-${r.id}`} className="min-w-0 flex-[1_1_280px]">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="font-bold">{r.name}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge(r.status)}`}
                    >
                      {ta(`status.${r.status}`)}
                    </span>
                  </div>
                  <p className="text-sm text-muted">
                    <span className="font-semibold text-foreground">{r.opportunity}</span> ·{' '}
                    {r.when}
                  </p>
                  {r.email && (
                    <p className="mt-1 text-sm">
                      <a className="font-semibold text-link underline" href={`mailto:${r.email}`}>
                        {r.email}
                      </a>
                    </p>
                  )}
                  {r.message && (
                    <p className="mt-2 rounded-xl bg-card px-3.5 py-2.5 text-sm whitespace-pre-line text-muted">
                      {r.message}
                    </p>
                  )}
                </div>

                {r.status === 'pending' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={pending}
                      aria-describedby={`app-${r.id}`}
                      onClick={() => {
                        decide(r.id, 'approved')
                      }}
                      className="btn btn-sm btn-primary"
                    >
                      {t('approve')}
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      aria-describedby={`app-${r.id}`}
                      onClick={() => {
                        decide(r.id, 'rejected')
                      }}
                      className="btn btn-sm btn-secondary"
                    >
                      {t('reject')}
                    </button>
                  </div>
                )}
              </div>
              {error?.id === r.id && (
                <p role="alert" className="text-sm text-danger">
                  {t(`errors.${error.key}`)}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
