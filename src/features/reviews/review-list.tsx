import { getFormatter, getTranslations } from 'next-intl/server'

import { averageRating } from './rating'

import { ReportButton } from '@/features/reports/report-button'
import type { Locale } from '@/i18n/routing'

export interface PublicReview {
  id: string
  rating: number
  comment: string | null
  author_name: string
  updated_at: string
}

/** The organization's public Reviews, newest first, with the average on top. */
export async function ReviewList({ locale, reviews }: { locale: Locale; reviews: PublicReview[] }) {
  const t = await getTranslations({ locale, namespace: 'reviews' })
  const format = await getFormatter({ locale })
  const average = averageRating(reviews)

  return (
    <section className="flex flex-col gap-3 md:col-span-2">
      <h2 className="text-2xl font-extrabold">{t('title')}</h2>
      {average === null ? (
        <p className="text-muted">{t('empty')}</p>
      ) : (
        <>
          <p className="font-semibold">
            {t('summary', {
              average: format.number(average, { maximumFractionDigits: 1 }),
              count: reviews.length,
            })}
          </p>
          <ul className="flex flex-col gap-3">
            {reviews.map((r) => (
              <li
                key={r.id}
                className="flex flex-col gap-1 rounded-2xl border border-foreground/15 bg-background/60 p-4"
              >
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold">{r.author_name}</span>
                  <span aria-hidden>{'★'.repeat(r.rating) + '☆'.repeat(5 - r.rating)}</span>
                  <span className="sr-only">{t('stars', { n: r.rating })}</span>
                  <span className="text-muted">
                    {format.dateTime(new Date(r.updated_at), {
                      dateStyle: 'medium',
                      timeZone: 'America/Bogota',
                    })}
                  </span>
                </p>
                {r.comment && <p className="whitespace-pre-line">{r.comment}</p>}
                <div>
                  <ReportButton targetType="review" targetId={r.id} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
