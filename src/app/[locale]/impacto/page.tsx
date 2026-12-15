import type { Metadata } from 'next'
import { getFormatter, getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'

import { Manito } from '@/components/manito'
import { PageShell } from '@/components/page-shell'
import { loadImpactSummary } from '@/features/impact/get-impact-summary'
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

interface BreakdownRow {
  key: string
  label: ReactNode
  publishedOpportunities: number
  confirmedHours: number
  barColor?: string
}

function BreakdownCard({
  title,
  emptyLabel,
  rows,
  formatMeta,
}: {
  title: string
  emptyLabel: string
  rows: readonly BreakdownRow[]
  formatMeta: (row: BreakdownRow) => string
}) {
  const usesHours = rows.some((row) => row.confirmedHours > 0)
  const max = Math.max(
    0,
    ...rows.map((row) => (usesHours ? row.confirmedHours : row.publishedOpportunities)),
  )

  return (
    <section className="sticker flex flex-col gap-5 p-6 md:p-8">
      <h2 style={display} className="text-[24px] font-bold tracking-[-0.02em] text-foreground">
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="rounded-xl bg-soft px-4 py-4 text-[15px] text-muted">{emptyLabel}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map((row) => {
            const weight = usesHours ? row.confirmedHours : row.publishedOpportunities
            return (
              <li key={row.key} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-foreground">
                    {row.label}
                  </span>
                  <span className="text-[14px] text-muted tabular-nums">{formatMeta(row)}</span>
                </div>
                <div
                  aria-hidden="true"
                  className="h-2.5 w-full overflow-hidden rounded-full bg-soft"
                >
                  <div
                    className={`h-full rounded-full ${row.barColor ? '' : 'bg-indigo'}`}
                    style={{
                      width: barWidth(weight, max),
                      ...(row.barColor ? { backgroundColor: row.barColor } : {}),
                    }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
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
    loadImpactSummary(() => publicBackend(locale)),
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

  const formatMeta = (row: BreakdownRow) =>
    `${t('opportunitiesCount', { count: row.publishedOpportunities })} · ${t('hoursCount', { hours: formatHours(row.confirmedHours) })}`

  const causeRows: BreakdownRow[] = summary.byCause.map((row) => {
    const color = CAUSE_COLORS[row.cause]
    return {
      key: row.cause,
      publishedOpportunities: row.publishedOpportunities,
      confirmedHours: row.confirmedHours,
      barColor: color,
      label: (
        <>
          <span
            aria-hidden="true"
            className="size-3 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
          {tc(row.cause)}
        </>
      ),
    }
  })

  const cityRows: BreakdownRow[] = summary.byCity.map((row) => ({
    key: row.isRemote ? '__remote__' : (row.city ?? '__unknown__'),
    publishedOpportunities: row.publishedOpportunities,
    confirmedHours: row.confirmedHours,
    label: row.isRemote ? (
      <span className="rounded-full bg-soft px-2.5 py-0.5 text-[14px] font-semibold text-foreground">
        {t('remote')}
      </span>
    ) : (
      row.city
    ),
  }))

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
          <BreakdownCard
            title={t('byCauseTitle')}
            emptyLabel={t('byCauseEmpty')}
            rows={causeRows}
            formatMeta={formatMeta}
          />
          <BreakdownCard
            title={t('byCityTitle')}
            emptyLabel={t('byCityEmpty')}
            rows={cityRows}
            formatMeta={formatMeta}
          />
        </div>

        <p className="text-[14px] leading-relaxed text-muted">{t('methodology')}</p>
      </div>
    </PageShell>
  )
}
