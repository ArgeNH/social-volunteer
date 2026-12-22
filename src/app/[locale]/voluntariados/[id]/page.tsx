import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getFormatter, getTranslations } from 'next-intl/server'
import { cache } from 'react'

import { ApplySessions } from '@/features/applications/apply-button'
import { getOpportunity } from '@/features/opportunities/get-opportunity'
import { averageRating } from '@/features/reviews/rating'
import { ReviewList } from '@/features/reviews/review-list'
import { OpportunityFavorite } from '@/features/favorites/opportunity-favorite'
import { ShareButton } from '@/features/opportunities/share-button'
import { ReportButton } from '@/features/reports/report-button'
import { JsonLd } from '@/components/json-ld'
import { PageShell } from '@/components/page-shell'
import { Link } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { publicBackend } from '@/lib/backend/public-server'
import { BRAND } from '@/lib/brand'
import { CAUSE_COLORS } from '@/lib/causes'
import { isAllDay, todayInBogota } from '@/lib/dates'
import { publicEnv } from '@/lib/env'
import { buildBreadcrumbJsonLd, buildEventJsonLd } from '@/lib/json-ld'
import { orgBadge } from '@/lib/org-badge'
import { isSeveralCities, isUndated, oldSourceYear } from '@/lib/public-call'
import { buildOpportunityMetadata, localizedUrl } from '@/lib/seo'

// One backend call per request, shared by generateMetadata and the page.
const load = cache((locale: Locale, id: string) => getOpportunity(publicBackend(locale), id))

const INCLUDES = ['transport', 'food', 'certificate'] as const

async function params(p: PageProps<'/[locale]/voluntariados/[id]'>['params']) {
  const { locale, id } = await p
  return { locale: routing.locales.includes(locale as Locale) ? (locale as Locale) : 'es', id }
}

export async function generateMetadata({
  params: p,
}: PageProps<'/[locale]/voluntariados/[id]'>): Promise<Metadata> {
  const { locale, id } = await params(p)
  const opp = await load(locale, id)
  if (!opp) return {}
  return buildOpportunityMetadata({
    locale,
    id,
    title: opp.title,
    description: opp.description,
    isSample: opp.is_sample,
  })
}

export default async function OpportunityPage({
  params: p,
}: PageProps<'/[locale]/voluntariados/[id]'>) {
  const { locale, id } = await params(p)
  const opp = await load(locale, id)
  if (!opp) notFound()

  const t = await getTranslations({ locale, namespace: 'opportunity' })
  const ts = await getTranslations({ locale, namespace: 'search' })
  const tc = await getTranslations({ locale, namespace: 'causes' })
  const ta = await getTranslations({ locale, namespace: 'apply' })
  const format = await getFormatter({ locale })
  const tr = await getTranslations({ locale, namespace: 'reviews' })
  const { data: reviews, error: reviewsError } = await publicBackend(locale).rpc(
    'organization_reviews',
    { p_org_id: opp.org_id },
  )
  if (reviewsError) throw new Error(`organization reviews failed: ${reviewsError.code}`)
  const rating = averageRating(reviews)
  const badge = orgBadge(opp.organization)
  const languageName = new Intl.DisplayNames([locale], { type: 'language' })
  const includes = opp.includes as Record<string, unknown>
  const included = INCLUDES.filter((k) => includes[k] === true)
  const place = [opp.address, opp.city].filter(Boolean).join(', ')
  const key = publicEnv.LOCATION_API_KEY
  const staticMap =
    !opp.is_remote && opp.lat !== null && opp.lng !== null && key
      ? `https://maps.geo.us-east-2.amazonaws.com/v2/static/map?style=Standard&width=640&height=320&zoom=15&center=${String(opp.lng)},${String(opp.lat)}&key=${encodeURIComponent(key)}`
      : null
  const unchangedSince = oldSourceYear(opp.source_modified_on, todayInBogota(new Date()))
  const range = (s: { starts_at: string; ends_at: string }) =>
    format.dateTimeRange(new Date(s.starts_at), new Date(s.ends_at), {
      dateStyle: 'full',
      ...(isAllDay(s.starts_at, s.ends_at) ? {} : { timeStyle: 'short' }),
      timeZone: 'America/Bogota',
    })

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: BRAND, url: localizedUrl(locale) },
    { name: ts('title'), url: localizedUrl(locale, '/buscar') },
    { name: opp.title, url: localizedUrl(locale, `/voluntariados/${opp.id}`) },
  ])
  const eventJsonLd = buildEventJsonLd({
    locale,
    opportunity: { ...opp, sessions: opp.allSessions },
  })

  const card = 'flex flex-col gap-2 rounded-3xl border-2 border-foreground bg-card p-6'
  return (
    <>
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={eventJsonLd} />
      <PageShell
        back={{ href: '/buscar', label: t('back') }}
        title={opp.title}
        eyebrow={
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-white/20 bg-white/10 px-3 py-1">
              <span
                aria-hidden
                className="size-2.5 rounded-full shadow-[0_0_0_2px_#ffffff]"
                style={{ background: CAUSE_COLORS[opp.cause] }}
              />
              {tc(opp.cause)}
            </span>
            {opp.is_sample && (
              <span className="rounded-full bg-sun px-3 py-1 text-ink">{ts('sample')}</span>
            )}
            {opp.source_url && (
              <span className="rounded-full bg-danger px-3 py-1 text-white dark:text-ink">
                {ts('publicCall')}
              </span>
            )}
          </p>
        }
        band={
          <p className="flex flex-wrap items-center gap-2 text-lg text-white/85">
            {opp.organization.status === 'verified' ? (
              <Link
                href={`/organizaciones/${opp.org_id}`}
                className="font-semibold text-white underline decoration-sun decoration-2 underline-offset-4 hover:text-sun"
              >
                {opp.organization.name}
              </Link>
            ) : (
              <span>{opp.organization.name}</span>
            )}
            {badge === 'verified' && (
              <span className="font-semibold text-sun">
                <span aria-hidden="true">✓</span> {t('verified')}
              </span>
            )}
            {badge === 'unclaimed' && <span className="font-semibold">{t('unclaimed')}</span>}
            {rating !== null && (
              <Link
                href={`/organizaciones/${opp.org_id}`}
                className="font-semibold text-white underline-offset-4 hover:underline"
              >
                <span aria-hidden>★</span>{' '}
                {tr('summary', {
                  average: format.number(rating, { maximumFractionDigits: 1 }),
                  count: reviews.length,
                })}
              </Link>
            )}
          </p>
        }
      >
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[1_1_560px] flex-col gap-6">
            <p className="sticker p-6 leading-[1.7] whitespace-pre-line md:p-7">
              {opp.description}
            </p>

            <section className="sticker flex flex-col gap-3 p-6 md:p-7">
              <h2 className="text-[28px] font-extrabold">{t('when')}</h2>
              {opp.recurrence_text && <p>{opp.recurrence_text}</p>}
              {/* For real calls the source's own wording (recurrence text) carries hours and spots. */}
              {!opp.source_url && opp.duration_hours !== null && (
                <p className="text-muted">{t('duration', { hours: opp.duration_hours })}</p>
              )}
              {opp.sessions.length === 0 ? (
                <p>
                  {isUndated({ ...opp, sessions: opp.allSessions })
                    ? ts('undated')
                    : t('noSessions')}
                </p>
              ) : opp.is_sample || opp.source_url ? (
                <>
                  {/* No apply button: samples take none; public calls take them at their source link. */}
                  <ul className="flex flex-col">
                    {opp.sessions.map((s) => (
                      <li key={s.id} className="border-t-2 border-foreground py-3">
                        {range(s)}
                        {/* Real calls manage their own spots; ours would only be a guess. */}
                        {!opp.source_url && <> · {t('spots', { n: s.spots_left })}</>}
                      </li>
                    ))}
                  </ul>
                  {opp.is_sample && <p className="font-bold">{ta('sample')}</p>}
                </>
              ) : (
                <ApplySessions
                  opportunityTitle={opp.title}
                  orgName={opp.organization.name}
                  {...(place ? { location: place } : {})}
                  sessions={opp.sessions.map((s) => ({
                    id: s.id,
                    when: range(s),
                    spots: t('spots', { n: s.spots_left }),
                    full: s.spots_left === 0,
                    startsAt: s.starts_at,
                    endsAt: s.ends_at,
                  }))}
                />
              )}
            </section>

            <div className="flex flex-wrap gap-6">
              <section className={`flex-[1_1_260px] ${card}`}>
                <h2 className="text-[22px] font-bold">{t('requirements')}</h2>
                {opp.min_age !== null ? (
                  <p>{t('minAge', { age: opp.min_age })}</p>
                ) : (
                  opp.source_url && <p>{t('minAgeUnknown')}</p>
                )}
                {opp.cost ? (
                  <p>{t('cost', { cost: opp.cost })}</p>
                ) : (
                  opp.source_url && <p>{t('costUnknown')}</p>
                )}
                {opp.skills.length > 0 && <p>{t('skills', { list: format.list(opp.skills) })}</p>}
                {opp.languages.length > 0 && (
                  <p>
                    {t('languages', {
                      list: format.list(opp.languages.map((l) => languageName.of(l) ?? l)),
                    })}
                  </p>
                )}
              </section>
              {included.length > 0 && (
                <section className={`flex-[1_1_260px] ${card}`}>
                  <h2 className="text-[22px] font-bold">{t('includes')}</h2>
                  <p className="flex flex-wrap gap-2">
                    {included.map((k) => (
                      <span
                        key={k}
                        className="rounded-full bg-soft px-3 py-1 text-sm font-semibold"
                      >
                        {t(`include.${k}`)}
                      </span>
                    ))}
                  </p>
                </section>
              )}
            </div>

            {opp.contact && (
              <section className={card}>
                <h2 className="text-[22px] font-bold">{t('contact')}</h2>
                <p className="break-words">{opp.contact}</p>
              </section>
            )}

            {reviews.length > 0 && <ReviewList locale={locale} reviews={reviews} />}
          </div>

          <aside className="flex min-w-0 flex-[1_1_340px] flex-col overflow-hidden rounded-3xl border-2 border-foreground bg-card">
            {staticMap && (
              <div className="relative border-b-2 border-foreground">
                {/* eslint-disable-next-line @next/next/no-img-element -- external static map; next/image would proxy the key */}
                <img
                  src={staticMap}
                  alt={t('mapAlt', { place: place || opp.title })}
                  width={640}
                  height={320}
                  // Each load is billed by Amazon Location: fetch it only once it nears the screen.
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full"
                />
                <span
                  aria-hidden
                  className="absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-danger"
                />
              </div>
            )}
            <div className="flex flex-col gap-3 p-6">
              <h2 className="text-[22px] font-bold">{t('where')}</h2>
              <p>
                {opp.is_remote ? t('remote') : isSeveralCities(opp) ? ts('severalCities') : place}
              </p>
              {opp.source_url && (
                <a
                  href={opp.source_url}
                  rel="noopener noreferrer"
                  target="_blank"
                  className="btn btn-primary w-full"
                >
                  {t('source')} <span aria-hidden="true">↗</span>
                  <span className="sr-only">{t('newTab')}</span>
                </a>
              )}
              {opp.source_url && opp.reviewed_on && (
                <p className="text-sm text-muted">
                  {t('reviewedOn', {
                    date: format.dateTime(new Date(opp.reviewed_on), {
                      dateStyle: 'long',
                      timeZone: 'UTC',
                    }),
                  })}
                </p>
              )}
              {opp.source_url && unchangedSince && (
                <p className="rounded-xl border-l-4 border-sun bg-soft px-3 py-2 text-sm">
                  {t('oldSource', { year: unchangedSince })}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <OpportunityFavorite opportunityId={opp.id} />
                <ShareButton title={opp.title} />
              </div>
              {badge === 'unclaimed' && (
                <Link
                  href={`/organizaciones/${opp.org_id}/administrar`}
                  className="text-sm font-semibold text-link underline underline-offset-2"
                >
                  {t('claimLink')}
                </Link>
              )}
              <ReportButton targetType="opportunity" targetId={opp.id} />
            </div>
          </aside>
        </div>
      </PageShell>
    </>
  )
}
