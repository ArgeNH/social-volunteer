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
      <section className="flex flex-col items-start gap-3">
        <Manito pose="senala" className="w-40" />
        <p>{ta('mineEmpty')}</p>
        <Link href="/buscar" className="btn btn-primary">
          {ta('search')}
        </Link>
      </section>
    )

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-col gap-2 rounded border border-current/40 p-4">
          <div id={`app-${r.id}`}>
            <Link href={`/voluntariados/${r.opportunityId}`} className="font-bold underline">
              {r.opportunity}
            </Link>
            <p className="text-sm">
              {r.org} · {r.when}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold">{t(`status.${r.status}`)}</span>
            {(r.status === 'pending' || r.status === 'approved') && (
              <button
                type="button"
                disabled={pending}
                aria-describedby={`app-${r.id}`}
                onClick={() => {
                  cancel(r.id)
                }}
                className="rounded border border-current px-3 py-1 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link disabled:opacity-60"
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
