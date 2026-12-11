'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { decideApplication } from './actions'

const btn =
  'rounded px-3 py-1 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flag disabled:opacity-60'

export interface OrgApplication {
  id: string
  status: 'pending' | 'approved'
  when: string
  opportunity: string
  name: string
  // The generated types say string, but these come back null (no message, not approved yet).
  message: string | null
  email: string | null
}

/** Pending applications with approve/reject, and approved ones with the volunteer's email. */
export function OrgApplications({ rows }: { rows: OrgApplication[] }) {
  const t = useTranslations('applications')
  const [error, setError] = useState<{ id: string; key: 'no_spots' | 'unknown' } | null>(null)
  const [pending, startTransition] = useTransition()

  const decide = (id: string, decision: 'approved' | 'rejected') => {
    setError(null)
    startTransition(async () => {
      const r = await decideApplication(id, decision)
      if (!r.ok) setError({ id, key: r.error ?? 'unknown' })
    })
  }

  if (rows.length === 0) return <p>{t('none')}</p>

  return (
    <>
      {(['pending', 'approved'] as const).map((status) => {
        const group = rows.filter((r) => r.status === status)
        if (group.length === 0) return null
        return (
          <section key={status} className="flex flex-col gap-2">
            <h3 className="font-bold">{t(status)}</h3>
            <ul className="flex flex-col gap-3">
              {group.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 rounded border border-current/40 p-4">
                  <div id={`app-${r.id}`}>
                    <p className="font-bold">{r.name}</p>
                    <p className="text-sm">
                      {r.opportunity} · {r.when}
                    </p>
                  </div>
                  {r.message && <p className="whitespace-pre-line">{r.message}</p>}
                  {r.email && (
                    <a className="underline" href={`mailto:${r.email}`}>
                      {r.email}
                    </a>
                  )}
                  {status === 'pending' && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={pending}
                        aria-describedby={`app-${r.id}`}
                        onClick={() => {
                          decide(r.id, 'approved')
                        }}
                        className={`${btn} bg-ink text-sun dark:bg-sun dark:text-ink`}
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
                        className={`${btn} border border-current`}
                      >
                        {t('reject')}
                      </button>
                    </div>
                  )}
                  {error?.id === r.id && (
                    <p role="alert" className="text-sm text-flag">
                      {t(`errors.${error.key}`)}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
