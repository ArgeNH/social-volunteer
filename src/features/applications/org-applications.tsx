'use client'

import { useTranslations } from 'next-intl'
import { Fragment, useState, useTransition } from 'react'

import { decideApplication } from './actions'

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

  const cell = 'px-4 py-3 align-top'
  return (
    <>
      {(['pending', 'approved'] as const).map((status) => {
        const group = rows.filter((r) => r.status === status)
        if (group.length === 0) return null
        return (
          <section key={status} className="flex flex-col gap-2">
            <h3 className="font-bold">{t(status)}</h3>
            {/* Wide on purpose: on phones it scrolls inside its own box, never the page. */}
            <div className="relative overflow-x-auto rounded-[20px] border-2 border-foreground">
              <table className="w-full min-w-[640px] border-collapse text-[15px]">
                <thead>
                  <tr className="bg-soft text-left">
                    <th scope="col" className={cell}>
                      {t('person')}
                    </th>
                    <th scope="col" className={cell}>
                      {t('when')}
                    </th>
                    <th scope="col" className={cell}>
                      {t('message')}
                    </th>
                    <th scope="col" className={cell}>
                      <span className="sr-only">{t('decision')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {group.map((r) => (
                    <Fragment key={r.id}>
                      <tr className="border-t border-foreground/15">
                        <td id={`app-${r.id}`} className={cell}>
                          <p className="font-semibold">{r.name}</p>
                          {r.email && (
                            <a className="text-sm underline" href={`mailto:${r.email}`}>
                              {r.email}
                            </a>
                          )}
                        </td>
                        <td className={cell}>
                          {r.opportunity}
                          <span className="block text-sm text-muted">{r.when}</span>
                        </td>
                        <td className={`${cell} whitespace-pre-line text-muted`}>{r.message}</td>
                        <td className={`${cell} whitespace-nowrap`}>
                          {status === 'pending' && (
                            <span className="flex gap-2">
                              <button
                                type="button"
                                disabled={pending}
                                aria-describedby={`app-${r.id}`}
                                onClick={() => {
                                  decide(r.id, 'approved')
                                }}
                                className="btn btn-primary h-10 disabled:opacity-60"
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
                                className="btn btn-secondary h-10 disabled:opacity-60"
                              >
                                {t('reject')}
                              </button>
                            </span>
                          )}
                        </td>
                      </tr>
                      {error?.id === r.id && (
                        <tr>
                          <td colSpan={4} className="px-4 pb-3 text-sm text-danger">
                            <p role="alert">{t(`errors.${error.key}`)}</p>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )
      })}
    </>
  )
}
