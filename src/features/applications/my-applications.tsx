'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { cancelApplication, getCertificate } from './actions'
import { certificateRowIds } from './certificate-rows'
import type { CancelErrorKey } from './errors'
import { formatHours } from './format-hours'
import { applicationRowActions } from './row-actions'

import { Manito } from '@/components/manito'
import { Link, useRouter } from '@/i18n/navigation'
import type { Enums } from '@/lib/backend/types'
import { buildGoogleCalendarUrl, downloadIcs, type CalendarEvent } from '@/lib/calendar'

export interface MyApplication {
  id: string
  status: Enums<'application_status'>
  startsAt: string
  isPast: boolean
  when: string
  opportunityId: string
  opportunity: string
  org: string
  hours: number | null
  /** Who cancelled it, when it was not the volunteer. */
  cancelledBy: 'organization' | 'moderation' | null
  /** Whether its page can still be opened. */
  isPublic: boolean
}

type Tab = 'upcoming' | 'pending' | 'history'

type RowError =
  { kind: 'cert'; opportunityId: string } | { kind: 'cancel'; id: string; key: CancelErrorKey }

export function MyApplications({ rows }: { rows: MyApplication[] }) {
  const t = useTranslations('apply')
  const ta = useTranslations('applications')
  const th = useTranslations('hours')
  const tc = useTranslations('certificate')
  const format = useFormatter()
  const router = useRouter()
  const [failed, setFailed] = useState<RowError | null>(null)
  const [pending, startTransition] = useTransition()

  const upcoming = rows.filter((r) => r.status === 'approved' && !r.isPast)
  const pendingRows = rows.filter((r) => r.status === 'pending')
  const history = rows.filter(
    (r) =>
      r.status === 'cancelled' || r.status === 'rejected' || (r.status === 'approved' && r.isPast),
  )

  const defaultTab: Tab =
    upcoming.length > 0 ? 'upcoming' : pendingRows.length > 0 ? 'pending' : 'history'
  const [tab, setTab] = useState<Tab>(defaultTab)

  const certificate = (row: MyApplication) => {
    setFailed(null)
    startTransition(async () => {
      const r = await getCertificate(row.opportunityId)
      if (r.ok) router.push(`/verificar/${r.code}`)
      else setFailed({ kind: 'cert', opportunityId: row.opportunityId })
    })
  }

  const cancel = (id: string) => {
    setFailed(null)
    startTransition(async () => {
      const r = await cancelApplication(id)
      if (!r.ok) setFailed({ kind: 'cancel', id, key: r.error })
      router.refresh()
    })
  }

  if (rows.length === 0)
    return (
      <section className="sticker flex flex-col items-start gap-3 p-6 md:p-8">
        <Manito pose="senala" className="w-40" />
        <p>{ta('mineEmpty')}</p>
        <Link href="/buscar" className="btn btn-primary">
          {ta('search')}
        </Link>
      </section>
    )

  const visible = tab === 'upcoming' ? upcoming : tab === 'pending' ? pendingRows : history
  const certificateRows = certificateRowIds(visible)

  const pill = (status: MyApplication['status']) =>
    status === 'approved'
      ? 'bg-[#1b7f3b] text-white'
      : status === 'pending'
        ? 'bg-sun text-ink'
        : 'bg-soft text-foreground'

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'upcoming', label: ta('upcoming'), count: upcoming.length },
    { id: 'pending', label: ta('pending'), count: pendingRows.length },
    { id: 'history', label: ta('history'), count: history.length },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label={ta('mineTitle')}
        className="flex flex-wrap items-center gap-2"
      >
        {tabs.map((item) => {
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id)
              }}
              className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
            >
              <span>{item.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${active ? 'bg-sun text-ink' : 'bg-soft text-foreground'}`}
              >
                {item.count}
              </span>
            </button>
          )
        })}
      </div>

      {visible.length === 0 ? (
        <p className="sticker p-6 text-muted">{ta('none')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((r) => {
            const calEvent: CalendarEvent = {
              title: r.opportunity,
              startsAt: r.startsAt,
              description: `${r.org} — Una Mano`,
            }
            const actions = applicationRowActions(r)
            return (
              <li
                key={r.id}
                className="flex flex-col gap-3 rounded-[20px] border-2 border-foreground bg-card px-5 py-4 shadow-[4px_4px_0_var(--foreground)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div id={`app-${r.id}`} className="min-w-0 flex-[1_1_280px]">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-0.5 text-[13px] font-semibold ${pill(r.status)}`}
                      >
                        {r.cancelledBy
                          ? t(`cancelledBy.${r.cancelledBy}`)
                          : t(`status.${r.status}`)}
                      </span>
                      <span className="text-sm font-semibold text-muted">{r.when}</span>
                    </div>
                    {r.isPublic ? (
                      <Link
                        href={`/voluntariados/${r.opportunityId}`}
                        className="text-lg font-bold underline-offset-2 hover:underline"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {r.opportunity}
                      </Link>
                    ) : (
                      <p
                        className="text-lg font-bold"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {r.opportunity}
                      </p>
                    )}
                    <p className="text-sm text-muted">{r.org}</p>
                    {r.status === 'approved' && r.isPast && (
                      <p className="mt-1 text-sm font-semibold">
                        {r.hours === null
                          ? th('minePending')
                          : r.hours === 0
                            ? th('mineNoShow')
                            : th('mine', { hours: formatHours(r.hours, format) })}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {certificateRows.has(r.id) && (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => {
                          certificate(r)
                        }}
                        className="btn btn-sm btn-secondary"
                      >
                        {tc('get')}
                      </button>
                    )}
                    {actions.calendar && (
                      <>
                        <a
                          href={buildGoogleCalendarUrl(calEvent)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm btn-primary"
                        >
                          {ta('googleCalendar')}
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            downloadIcs(calEvent, r.id)
                          }}
                          className="btn btn-sm btn-secondary"
                        >
                          {ta('downloadIcs')}
                        </button>
                      </>
                    )}
                    {actions.cancel && (
                      <button
                        type="button"
                        disabled={pending}
                        aria-describedby={`app-${r.id}`}
                        onClick={() => {
                          cancel(r.id)
                        }}
                        className="btn btn-sm btn-ghost"
                      >
                        {t('cancel')}
                      </button>
                    )}
                  </div>
                </div>
                {certificateRows.has(r.id) &&
                  failed?.kind === 'cert' &&
                  failed.opportunityId === r.opportunityId && (
                    <p role="alert" className="text-sm text-danger">
                      {tc('error')}
                    </p>
                  )}
                {failed?.kind === 'cancel' && failed.id === r.id && (
                  <p role="alert" className="text-sm text-danger">
                    {t(`errors.${failed.key}`)}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
