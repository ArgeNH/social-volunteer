'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { confirmHours } from './actions'
import { formatHours } from './format-hours'

export interface OrgHoursRow {
  id: string
  when: string
  opportunity: string
  name: string
  /** The Session's duration, used until hours are confirmed. */
  defaultHours: number
  hours: number | null
}

/** Approved applications of ended Sessions: confirm, adjust or mark as no-show. */
export function OrgHours({ rows }: { rows: OrgHoursRow[] }) {
  const t = useTranslations('hours')
  const format = useFormatter()
  const [failed, setFailed] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const save = (id: string, hours: number) => {
    setFailed(null)
    startTransition(async () => {
      if (!(await confirmHours(id, hours)).ok) setFailed(id)
    })
  }

  if (rows.length === 0) return <p className="text-muted">{t('none')}</p>

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-col gap-3 rounded-2xl bg-background p-4">
          <form
            className="flex flex-wrap items-end justify-between gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              save(r.id, Number(new FormData(e.currentTarget).get('hours')))
            }}
          >
            <div id={`hours-${r.id}`} className="min-w-0 flex-[1_1_280px]">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="font-bold">{r.name}</span>
                <span
                  className={`rounded-lg px-2.5 py-0.5 text-[13px] font-semibold ${r.hours === null ? 'bg-sun text-ink' : 'bg-forest text-white'}`}
                >
                  {r.hours === null
                    ? t('toConfirm')
                    : r.hours === 0
                      ? t('noShow')
                      : t('confirmed', { hours: formatHours(r.hours, format) })}
                </span>
              </div>
              <p className="text-sm text-muted">
                <span className="font-semibold text-foreground">{r.opportunity}</span> · {r.when}
              </p>
              {r.hours === null && <p className="mt-1 text-sm">{t('authorizes')}</p>}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                {t('hoursLabel')}
                <input
                  name="hours"
                  type="number"
                  step="0.25"
                  min={0}
                  max={999}
                  required
                  defaultValue={r.hours ?? r.defaultHours}
                  className="field-input w-28"
                />
              </label>
              <button
                type="submit"
                disabled={pending}
                aria-describedby={`hours-${r.id}`}
                className="btn btn-sm btn-primary"
              >
                {r.hours === null ? t('confirm') : t('update')}
              </button>
              <button
                type="button"
                disabled={pending}
                aria-describedby={`hours-${r.id}`}
                onClick={() => {
                  save(r.id, 0)
                }}
                className="btn btn-sm btn-secondary"
              >
                {t('markNoShow')}
              </button>
            </div>
          </form>
          {failed === r.id && (
            <p role="alert" className="text-sm text-danger">
              {t('error')}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}
