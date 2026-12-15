import type { Metadata } from 'next'
import { getFormatter, getTranslations } from 'next-intl/server'

import { Manito } from '@/components/manito'
import { PageShell } from '@/components/page-shell'
import { getImpactSummary } from '@/features/impact/get-impact-summary'
import { Link } from '@/i18n/navigation'
import { publicBackend } from '@/lib/backend/public-server'
import { CAUSE_COLORS } from '@/lib/causes'
import { buildPublicMetadata, resolveLocale } from '@/lib/seo'

// Revalidate public aggregate metrics every 5 minutes.
export const revalidate = 300

const display = { fontFamily: 'var(--font-display)' }

function barWidth(value: number, max: number): string {
  if (max <= 0 || value <= 0) return '0%'
  const pct = Math.max(6, Math.round((value / max) * 100))
  return `${String(Math.min(100, pct))}%`
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/impacto'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'impact' })
  return buildPublicMetadata({
    locale,
    pathname: '/impacto',
    title: t('metaTitle'),
    description: t('metaDescription'),
  })
}

export default async function ImpactPage({ params }: PageProps<'/[locale]/impacto'>) {
  const locale = resolveLocale((await params).locale)
  const [t, tc, format, summary] = await Promise.all([
    getTranslations({ locale, namespace: 'impact' }),
    getTranslations({ locale, namespace: 'causes' }),
    getFormatter({ locale }),
    getImpactSummary(publicBackend(locale)),
  ])

  const formatHours = (hours: number) =>
    format.number(hours, { minimumFractionDigits: 0, maximumFractionDigits: 1 })

  const metrics = [
    {
      key: 'confirmedHours',
      value: formatHours(summary.confirmedHours),
      label: t('metrics.confirmedHours'),
      hint: t('metrics.confirmedHoursHint'),
    },
    {
      key: 'activeVolunteers',
      value: format.number(summary.activeVolunteers),
      label: t('metrics.activeVolunteers'),
      hint: t('metrics.activeVolunteersHint'),
    },
    {
      key: 'verifiedOrganizations',
      value: format.number(summary.verifiedOrganizations),
      label: t('metrics.verifiedOrganizations'),
      hint: t('metrics.verifiedOrganizationsHint'),
    },
    {
      key: 'publishedOpportunities',
      value: format.number(summary.publishedOpportunities),
      label: t('metrics.publishedOpportunities'),
      hint: t('metrics.publishedOpportunitiesHint'),
    },
  ] as const

  const showZeroState = summary.confirmedHours === 0 || summary.activeVolunteers === 0

  const causeUsesHours = summary.byCause.some((row) => row.confirmedHours > 0)
  const causeMax = Math.max(
    0,
    ...summary.byCause.map((row) =>
      causeUsesHours ? row.confirmedHours : row.publishedOpportunities,
    ),
  )

  const cityUsesHours = summary.byCity.some((row) => row.confirmedHours > 0)
  const cityMax = Math.max(
    0,
    ...summary.byCity.map((row) =>
      cityUsesHours ? row.confirmedHours : row.publishedOpportunities,
    ),
  )

  return (
    <PageShell
      title={t('title')}
      eyebrow={<p className="max-w-[46ch] text-[16px] text-white/85">{t('lead')}</p>}
      actions={
        <Link href="/buscar" className="btn btn-sun">
          {t('cta')}
        </Link>
      }
    >
      <div className="flex flex-col gap-6">
        <section
          aria-label={t('title')}
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {metrics.map((metric) => (
            <div key={metric.key} className="sticker flex flex-col justify-between gap-3 p-6">
              <p
                style={display}
                className="text-[40px] leading-none font-extrabold tracking-[-0.03em] text-foreground tabular-nums"
              >
                {metric.value}
              </p>
              <div className="flex flex-col gap-1">
                <h2 className="text-[16px] font-semibold text-foreground">{metric.label}</h2>
                <p className="text-[14px] leading-snug text-muted">{metric.hint}</p>
              </div>
            </div>
          ))}
        </section>

        {showZeroState && (
          <section className="flex flex-col items-start gap-4 rounded-2xl border-2 border-foreground bg-soft px-6 py-5 sm:flex-row sm:items-center">
            <Manito pose="saluda" className="size-16 shrink-0" />
            <div className="flex flex-col gap-1">
              <h2
                style={display}
                className="text-[20px] font-bold tracking-[-0.01em] text-foreground"
              >
                {t('zeroStateTitle')}
              </h2>
              <p className="text-[15px] leading-relaxed text-muted">{t('zeroStateBody')}</p>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="sticker flex flex-col gap-5 p-6 md:p-8">
            <h2
              style={display}
              className="text-[24px] font-bold tracking-[-0.02em] text-foreground"
            >
              {t('byCauseTitle')}
            </h2>
            {summary.byCause.length === 0 ? (
              <p className="rounded-xl bg-soft px-4 py-4 text-[15px] text-muted">
                {t('byCauseEmpty')}
              </p>
            ) : (
              <ul className="flex flex-col gap-4">
                {summary.byCause.map((row) => {
                  const weight = causeUsesHours ? row.confirmedHours : row.publishedOpportunities
                  const color = CAUSE_COLORS[row.cause]
                  return (
                    <li key={row.cause} className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-foreground">
                          <span
                            aria-hidden="true"
                            className="size-3 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          {tc(row.cause)}
                        </span>
                        <span className="text-[14px] text-muted tabular-nums">
                          {t('opportunitiesCount', { count: row.publishedOpportunities })} ·{' '}
                          {t('hoursCount', { hours: formatHours(row.confirmedHours) })}
                        </span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="h-2.5 w-full overflow-hidden rounded-full bg-soft"
                      >
                        <div
                          className="h-full rounded-full"
                          style={{ width: barWidth(weight, causeMax), backgroundColor: color }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="sticker flex flex-col gap-5 p-6 md:p-8">
            <h2
              style={display}
              className="text-[24px] font-bold tracking-[-0.02em] text-foreground"
            >
              {t('byCityTitle')}
            </h2>
            {summary.byCity.length === 0 ? (
              <p className="rounded-xl bg-soft px-4 py-4 text-[15px] text-muted">
                {t('byCityEmpty')}
              </p>
            ) : (
              <ul className="flex flex-col gap-4">
                {summary.byCity.map((row) => {
                  const weight = cityUsesHours ? row.confirmedHours : row.publishedOpportunities
                  const key = row.isRemote ? '__remote__' : (row.city ?? '__unknown__')
                  return (
                    <li key={key} className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-foreground">
                          {row.isRemote ? (
                            <span className="rounded-full bg-soft px-2.5 py-0.5 text-[14px] font-semibold text-foreground">
                              {t('remote')}
                            </span>
                          ) : (
                            row.city
                          )}
                        </span>
                        <span className="text-[14px] text-muted tabular-nums">
                          {t('opportunitiesCount', { count: row.publishedOpportunities })} ·{' '}
                          {t('hoursCount', { hours: formatHours(row.confirmedHours) })}
                        </span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="h-2.5 w-full overflow-hidden rounded-full bg-soft"
                      >
                        <div
                          className="h-full rounded-full bg-indigo"
                          style={{ width: barWidth(weight, cityMax) }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>

        <p className="text-[14px] leading-relaxed text-muted">{t('methodology')}</p>
      </div>
    </PageShell>
  )
}
