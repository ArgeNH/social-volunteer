'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { saveReview } from './actions'

export interface ReviewOption {
  orgId: string
  orgName: string
  rating: number | null
  comment: string | null
  hidden: boolean
}

/** Organizations where the volunteer has Confirmed Hours: write or edit one Review each. */
export function MyReviews({ options }: { options: ReviewOption[] }) {
  const t = useTranslations('reviews')
  const [status, setStatus] = useState<{ id: string; ok: boolean } | null>(null)
  const [pending, startTransition] = useTransition()

  if (options.length === 0) return null

  return (
    <section className="sticker flex flex-col gap-4 p-6 md:p-7">
      <h2 className="text-2xl font-extrabold">{t('mineTitle')}</h2>
      <ul className="flex flex-col gap-3">
        {options.map((o) => (
          <li
            key={o.orgId}
            className="flex flex-col gap-3 rounded-2xl border border-foreground/15 bg-background/60 p-4"
          >
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                const form = new FormData(e.currentTarget)
                setStatus(null)
                startTransition(async () => {
                  const r = await saveReview(
                    o.orgId,
                    Number(form.get('rating')),
                    (form.get('comment') as string | null) ?? '',
                  )
                  setStatus({ id: o.orgId, ok: r.ok })
                })
              }}
            >
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 font-bold">{o.orgName}</legend>
                {o.hidden && (
                  <p className="rounded-xl bg-soft px-3 py-2 text-sm font-semibold">
                    {t('hidden')}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label key={n} className="inline-flex items-center gap-1 text-sm font-semibold">
                      <input
                        type="radio"
                        name="rating"
                        value={n}
                        required
                        defaultChecked={o.rating === n}
                      />
                      {t('stars', { n })}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                {t('commentLabel')}
                <textarea
                  name="comment"
                  rows={3}
                  maxLength={1000}
                  defaultValue={o.comment ?? ''}
                  className="field-input"
                />
              </label>
              <div>
                <button type="submit" disabled={pending} className="btn btn-sm btn-primary">
                  {o.rating === null ? t('publish') : t('update')}
                </button>
              </div>
            </form>
            {status?.id === o.orgId && (
              <p
                role={status.ok ? 'status' : 'alert'}
                className={`text-sm ${status.ok ? '' : 'text-danger'}`}
              >
                {status.ok ? t('saved') : t('error')}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
