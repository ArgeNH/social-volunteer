'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { cancelApplication } from './actions'

import { Manito } from '@/components/manito'
import { Link, useRouter } from '@/i18n/navigation'
import type { Enums } from '@/lib/backend/types'

export interface MyApplication {
  id: string
  status: Enums<'application_status'>
  when: string
  opportunityId: string
  opportunity: string
  org: string
}

export function MyApplications({ rows }: { rows: MyApplication[] }) {
  const t = useTranslations('apply')
  const ta = useTranslations('applications')
  const router = useRouter()
  const [failed, setFailed] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const cancel = (id: string) => {
    setFailed(null)
    startTransition(async () => {
      const r = await cancelApplication(id)
      if (!r.ok) setFailed(id)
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

  const pill = (status: MyApplication['status']) =>
    status === 'approved'
      ? 'bg-[#1b7f3b] text-white'
      : status === 'pending'
        ? 'bg-sun text-ink'
        : 'bg-soft text-foreground'
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r, i) => (
        <li
          key={r.id}
          className={`flex flex-col gap-2 rounded-[20px] border-2 border-foreground bg-card px-5 py-4 ${i === 0 ? 'shadow-[5px_5px_0_var(--foreground)]' : ''}`}
        >
          <div className="flex flex-wrap items-center gap-4">
            <p style={{ fontFamily: 'var(--font-display)' }} className="flex-[0_0_180px] font-bold">
              {r.when}
            </p>
            <div id={`app-${r.id}`} className="min-w-0 flex-[1_1_260px]">
              <Link href={`/voluntariados/${r.opportunityId}`} className="font-semibold underline">
                {r.opportunity}
              </Link>
              <p className="text-sm text-muted">{r.org}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-[13px] font-semibold ${pill(r.status)}`}>
              {t(`status.${r.status}`)}
            </span>
            {(r.status === 'pending' || r.status === 'approved') && (
              <button
                type="button"
                disabled={pending}
                aria-describedby={`app-${r.id}`}
                onClick={() => {
                  cancel(r.id)
                }}
                className="btn btn-secondary h-10 disabled:opacity-60"
              >
                {t('cancel')}
              </button>
            )}
          </div>
          {failed === r.id && (
            <p role="alert" className="text-sm text-danger">
              {t('errors.cancel')}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}
