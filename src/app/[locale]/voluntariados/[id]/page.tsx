import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getFormatter, getTranslations } from 'next-intl/server'
import { cache } from 'react'

import { ApplySessions } from '@/features/applications/apply-button'
import { getOpportunity } from '@/features/opportunities/get-opportunity'
import { OpportunityFavorite } from '@/features/favorites/opportunity-favorite'
import { ShareButton } from '@/features/opportunities/share-button'
import { Link } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { publicBackend } from '@/lib/backend/public-server'
import { BRAND } from '@/lib/brand'
import { isAllDay } from '@/lib/dates'
import { publicEnv } from '@/lib/env'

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
  const title = `${opp.title} · ${BRAND}`
  const description = opp.description.slice(0, 160)
  return { title, description, openGraph: { title, description, locale, type: 'article' } }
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
  const languageName = new Intl.DisplayNames([locale], { type: 'language' })
  const includes = opp.includes as Record<string, unknown>
  const included = INCLUDES.filter((k) => includes[k] === true)
  const place = [opp.address, opp.city].filter(Boolean).join(', ')
  const key = publicEnv.LOCATION_API_KEY
  const staticMap =
    !opp.is_remote && opp.lat !== null && opp.lng !== null && key
      ? `https://maps.geo.us-east-2.amazonaws.com/v2/static/map?style=Standard&width=640&height=320&zoom=15&center=${String(opp.lng)},${String(opp.lat)}&key=${encodeURIComponent(key)}`
      : null
  const range = (s: { starts_at: string; ends_at: string }) =>
    format.dateTimeRange(new Date(s.starts_at), new Date(s.ends_at), {
      dateStyle: 'full',
      ...(isAllDay(s.starts_at, s.ends_at) ? {} : { timeStyle: 'short' }),
      timeZone: 'America/Bogota',
    })

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Link href="/buscar" className="self-start text-sm underline underline-offset-2">
        ← {t('back')}
      </Link>

      <header className="flex flex-col gap-2">
        <p className="flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wide">
          <span>{tc(opp.cause)}</span>
          {opp.is_sample && <span className="rounded bg-sun/40 px-1.5">{ts('sample')}</span>}
          {opp.source_url && (
            <span className="rounded bg-danger px-1.5 text-white dark:text-ink">
              {ts('publicCall')}
            </span>
          )}
        </p>
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{opp.title}</h1>
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-bold">{opp.organization.name}</span>
          {opp.organization.status === 'verified' && (
            <span className="rounded border border-current px-1.5 text-xs font-bold">
              ✓ {t('verified')}
            </span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <OpportunityFavorite opportunityId={opp.id} />
          <ShareButton title={opp.title} />
        </div>
      </header>

      <p className="max-w-prose whitespace-pre-line">{opp.description}</p>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">{t('where')}</h2>
        {opp.is_remote ? (
          <p>{t('remote')}</p>
        ) : (
          <>
            {place && <p>{place}</p>}
            {staticMap && (
              <div className="relative overflow-hidden rounded border border-current/15">
                {/* eslint-disable-next-line @next/next/no-img-element -- external static map; next/image would proxy the key */}
                <img
                  src={staticMap}
                  alt={t('mapAlt', { place: place || opp.title })}
                  width={640}
                  height={320}
                  className="h-auto w-full"
                />
                <span
                  aria-hidden
                  className="absolute left-1/2 top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-danger"
                />
              </div>
            )}
          </>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">{t('when')}</h2>
        {opp.recurrence_text && <p>{opp.recurrence_text}</p>}
        {/* For real calls the source's own wording (recurrence text) carries hours and spots. */}
        {!opp.source_url && <p>{t('duration', { hours: opp.duration_hours })}</p>}
        {opp.sessions.length === 0 ? (
          <p>{t('noSessions')}</p>
        ) : opp.is_sample || opp.source_url ? (
          <>
            {/* No apply button: samples take none; public calls take them at their source link. */}
            <ul className="flex flex-col gap-1">
              {opp.sessions.map((s) => (
                <li key={s.id}>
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
            sessions={opp.sessions.map((s) => ({
              id: s.id,
              when: range(s),
              spots: t('spots', { n: s.spots_left }),
            }))}
          />
        )}
      </section>

      <section className="flex flex-col gap-1">
        <h2 className="text-xl font-bold">{t('requirements')}</h2>
        <p>{t('minAge', { age: opp.min_age })}</p>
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
        <section className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">{t('includes')}</h2>
          <p>{format.list(included.map((k) => t(`include.${k}`)))}</p>
        </section>
      )}

      {opp.contact && (
        <section className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">{t('contact')}</h2>
          <p className="break-words">{opp.contact}</p>
        </section>
      )}

      {opp.source_url && (
        <p>
          <a
            href={opp.source_url}
            rel="noopener noreferrer"
            target="_blank"
            className="font-bold underline underline-offset-2"
          >
            {t('source')} ↗
          </a>
        </p>
      )}
    </main>
  )
}
