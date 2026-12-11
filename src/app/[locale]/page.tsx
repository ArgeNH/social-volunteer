import type { Metadata } from 'next'
import { getFormatter, getTranslations } from 'next-intl/server'

import { Manito } from '@/components/manito'
import { AppMock } from '@/features/landing/app-mock'
import { getLandingData } from '@/features/landing/landing-data'
import { Link } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { publicBackend } from '@/lib/backend/public-server'
import { BRAND } from '@/lib/brand'
import { CAUSE_COLORS } from '@/lib/causes'

// Real counts on every request.
export const dynamic = 'force-dynamic'

const asLocale = (l: string): Locale =>
  routing.locales.includes(l as Locale) ? (l as Locale) : 'es'

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const locale = asLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'landing' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    openGraph: {
      title: t('metaTitle'),
      description: t('metaDescription'),
      locale,
      type: 'website',
    },
    other: { 'page-type': 'software', 'site-kind': 'software' },
  }
}

const display = { fontFamily: 'var(--font-display)' }
const h2 = 'text-[30px] leading-[1.1] font-bold tracking-[-0.02em] lg:text-[48px]'
const cardTitle = 'text-lg leading-snug font-bold lg:text-xl'
const card = 'rounded-[20px] border border-current/12 bg-background p-6'

function Photo({
  src,
  alt,
  className,
  sizes,
}: {
  src: string
  alt: string
  className: string
  sizes: string
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static files with their own srcset
    <img
      src={`/landing/${src}-960.jpg`}
      srcSet={`/landing/${src}-500.jpg 500w, /landing/${src}-960.jpg 960w`}
      sizes={sizes}
      alt={alt}
      width={960}
      height={640}
      loading="lazy"
      decoding="async"
      className={`w-full rounded-[20px] object-cover ${className}`}
    />
  )
}

export default async function Home({ params }: PageProps<'/[locale]'>) {
  const locale = asLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'landing' })
  const ts = await getTranslations({ locale, namespace: 'search' })
  const tc = await getTranslations({ locale, namespace: 'causes' })
  const tp = await getTranslations({ locale, namespace: 'footer' })
  const format = await getFormatter({ locale })
  const data = await getLandingData(publicBackend(locale))
  const firstCall = data.publicCalls[0]

  return (
    <>
      <main id="top" className="landing">
        <section className="hero bg-indigo text-white" data-enter>
          <div className="wrap h-full">
            <div className="hero-text flex h-full flex-col gap-8">
              <div className="grid gap-x-6 gap-y-6 lg:grid-cols-12 lg:items-end">
                <h1
                  style={display}
                  className="text-[40px] leading-[1.02] font-bold tracking-[-0.035em] lg:col-span-7 lg:text-[72px]"
                >
                  {t('h1')}
                </h1>
                <div className="flex flex-col gap-5 lg:col-span-5 lg:col-start-8">
                  <div className="flex items-end gap-4">
                    <p className="text-lg leading-[1.5] lg:text-xl">
                      {t('lead', { calls: data.callCount })}
                    </p>
                    <Manito pose="saluda" className="hidden w-28 flex-none sm:block lg:w-32" />
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Link href="/buscar" className="btn btn-sun">
                      {t('primary')}
                    </Link>
                    <a href="#convocatorias" className="btn btn-secondary">
                      {t('secondary')}
                    </a>
                  </div>
                </div>
              </div>
              <div className="min-h-0 flex-1">
                <AppMock locale={locale} preview={data.preview} pins={data.pins} />
              </div>
            </div>
          </div>
        </section>

        <section
          id="como-funciona"
          className="bg-current/[0.03]"
          style={{ ['--hm' as string]: 2, ['--ht' as string]: 2 }}
        >
          <div className="wrap flex flex-col gap-12">
            <div className="flex max-w-[62ch] flex-col gap-4">
              <h2 style={display} className={h2}>
                {t('howTitle')}
              </h2>
              <p className="text-lg leading-[1.6]">{t('howLead')}</p>
            </div>
            <ol className="grid gap-6 lg:grid-cols-3">
              <li className={`flex flex-col gap-5 ${card}`}>
                <div
                  role="img"
                  data-ui
                  aria-label={t('how1Title')}
                  className="flex h-40 flex-col justify-center gap-3 rounded-xl bg-current/[0.04] p-5 text-sm"
                >
                  <span className="flex items-center justify-between rounded-lg border border-current/15 bg-background px-3 py-2">
                    {ts('radius')}
                    <b className="font-medium">{ts('radiusValue', { km: 10 })}</b>
                  </span>
                  <span className="flex flex-wrap gap-2">
                    {(['environment', 'animals', 'education'] as const).map((c, i) => (
                      <span
                        key={c}
                        className={`rounded-full px-2.5 py-0.5 text-[13px] ${i === 0 ? 'text-white' : 'border border-current/15 bg-background'}`}
                        style={i === 0 ? { background: CAUSE_COLORS[c] } : undefined}
                      >
                        {tc(c)}
                      </span>
                    ))}
                  </span>
                </div>
                <h3 style={display} className={cardTitle}>
                  <span className="mr-2 opacity-60">1</span>
                  {t('how1Title')}
                </h3>
                <p className="leading-[1.6]">{t('how1Body')}</p>
              </li>
              <li className={`flex flex-col gap-5 ${card}`}>
                <div
                  role="img"
                  data-ui
                  aria-label={t('how2Title')}
                  className="flex h-40 flex-col justify-center gap-2 rounded-xl bg-current/[0.04] p-5 text-sm"
                >
                  <span className="flex flex-wrap gap-2 text-[13px] font-medium">
                    {firstCall && <span>{tc(firstCall.cause)}</span>}
                    <span className="rounded bg-danger px-1.5 text-white dark:text-ink">
                      {ts('publicCall')}
                    </span>
                  </span>
                  <span style={display} className="text-base leading-snug font-medium">
                    {firstCall?.title ?? t('how2Title')}
                  </span>
                  {firstCall && <span className="opacity-75">{firstCall.org_name}</span>}
                </div>
                <h3 style={display} className={cardTitle}>
                  <span className="mr-2 opacity-60">2</span>
                  {t('how2Title')}
                </h3>
                <p className="leading-[1.6]">{t('how2Body')}</p>
              </li>
              <li className={`flex flex-col gap-5 ${card}`}>
                <div
                  role="img"
                  data-ui
                  aria-label={t('how3Title')}
                  className="flex h-40 items-center justify-center gap-4 rounded-xl bg-current/[0.04] p-5 text-sm"
                >
                  <span className="inline-flex items-center gap-1 rounded bg-danger px-2 py-0.5 text-[13px] font-medium text-white dark:text-ink">
                    ♥ {t('how3Saved')}
                  </span>
                  <span className="underline underline-offset-2">{t('how3Favorites')}</span>
                </div>
                <h3 style={display} className={cardTitle}>
                  <span className="mr-2 opacity-60">3</span>
                  {t('how3Title')}
                </h3>
                <p className="leading-[1.6]">{t('how3Body')}</p>
              </li>
            </ol>
          </div>
        </section>

        <section id="convocatorias" style={{ ['--hm' as string]: 2, ['--ht' as string]: 2 }}>
          <div className="wrap flex flex-col gap-12">
            <div className="flex max-w-[62ch] flex-col gap-4">
              <h2 style={display} className={h2}>
                {t('callsTitle')}
              </h2>
              <p className="text-lg leading-[1.6]">{t('callsLead')}</p>
            </div>
            <div className="grid gap-x-6 gap-y-6 lg:grid-cols-12">
              <ul className="flex flex-col gap-4 lg:col-span-6">
                {data.publicCalls.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/voluntariados/${c.id}`}
                      className="lift flex flex-col gap-2 rounded-[20px] border border-current/12 p-5 hover:border-current/30"
                    >
                      <span className="flex flex-wrap items-center gap-2 text-[13px] font-medium">
                        <span
                          className="size-2.5 rounded-full"
                          style={{ background: CAUSE_COLORS[c.cause] }}
                        />
                        {tc(c.cause)}
                        <span className="rounded bg-danger px-1.5 text-white dark:text-ink">
                          {ts('publicCall')}
                        </span>
                      </span>
                      <span style={display} className={cardTitle}>
                        {c.title}
                      </span>
                      <span className="text-sm opacity-80">
                        {c.org_name} ·{' '}
                        {format.dateTime(new Date(c.next_session_at), {
                          dateStyle: 'medium',
                          timeZone: 'America/Bogota',
                        })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="lg:col-span-5 lg:col-start-8">
                <Photo
                  src="photo-f131313301"
                  alt={t('callsPhotoAlt')}
                  className="aspect-[4/5] lg:aspect-[4/3]"
                  // The phone crop is 4:5 of a 3:2 file: ask for the wider file so it is never blown up.
                  sizes="(max-width: 1023px) 200vw, 40vw"
                />
              </div>
            </div>
          </div>
        </section>

        <section id="confianza" className="bg-current/[0.03]" style={{ ['--hm' as string]: 2 }}>
          <div className="wrap flex flex-col gap-12">
            <h2 style={display} className={`${h2} max-w-[24ch]`}>
              {t('trustTitle')}
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className={`flex flex-col gap-3 ${card}`}>
                <h3 style={display} className={cardTitle}>
                  {t('trust1Title')}
                </h3>
                <p className="leading-[1.6]">{t('trust1Body')}</p>
              </div>
              <div className={`flex flex-col gap-3 ${card}`}>
                <h3 style={display} className={cardTitle}>
                  {t('trust2Title')}
                </h3>
                <p className="leading-[1.6]">{t('trust2Body')}</p>
              </div>
              <div className={`flex flex-col gap-3 ${card}`}>
                <h3 style={display} className={cardTitle}>
                  {t('trust3Title')}
                </h3>
                <p className="leading-[1.6]">{t('trust3Body')}</p>
                <Link
                  href="/privacidad"
                  className="mt-auto font-medium underline underline-offset-4"
                >
                  {t('trustLink')}
                </Link>
              </div>
              <Photo
                src="photo-f153475486"
                alt={t('trustPhotoAlt')}
                className="aspect-square"
                sizes="(max-width: 639px) 150vw, 25vw"
              />
            </div>
          </div>
        </section>

        <section id="preguntas" className="faq" style={{ ['--hm' as string]: 2 }}>
          <div className="wrap grid gap-x-6 gap-y-12 lg:grid-cols-12">
            <div className="flex flex-col gap-10 lg:col-span-6">
              <h2 style={display} className={h2}>
                {t('faqTitle')}
              </h2>
              {data.sample && firstCall && (
                <div
                  role="img"
                  data-ui
                  aria-label={t('badgesLabel')}
                  className="flex flex-col gap-3 rounded-[20px] bg-current/[0.04] p-6"
                >
                  <span className="flex flex-col gap-1 rounded-xl border border-current/12 bg-background p-4">
                    <span className="text-[13px] font-medium">
                      <span className="rounded bg-sun/40 px-1.5">{ts('sample')}</span>
                    </span>
                    <span style={display} className="font-medium">
                      {data.sample.title}
                    </span>
                    <span className="text-sm opacity-80">{data.sample.org_name}</span>
                  </span>
                  <span className="flex flex-col gap-1 rounded-xl border border-current/12 bg-background p-4">
                    <span className="text-[13px] font-medium">
                      <span className="rounded bg-danger px-1.5 text-white dark:text-ink">
                        {ts('publicCall')}
                      </span>
                    </span>
                    <span style={display} className="font-medium">
                      {firstCall.title}
                    </span>
                    <span className="text-sm opacity-80">{firstCall.org_name}</span>
                  </span>
                </div>
              )}
            </div>
            <dl className="flex flex-col divide-y divide-current/12 lg:col-span-5 lg:col-start-8">
              {(
                [
                  ['faq1Q', 'faq1A'],
                  ['faq2Q', 'faq2A'],
                  ['faq3Q', 'faq3A'],
                  ['faq4Q', 'faq4A'],
                  ['faq5Q', 'faq5A'],
                ] as const
              ).map(([q, a]) => (
                // The fifth answer fits from 1280 up; below it the column is too narrow for one screen.
                <div
                  key={q}
                  className={`flex-col gap-2 py-4 first:pt-0 ${q === 'faq5Q' ? 'hidden xl:flex' : 'flex'}`}
                >
                  <dt style={display} className={cardTitle}>
                    {t(q)}
                  </dt>
                  <dd className="leading-[1.6]">{t(a)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="closing" id="contact">
        <div className="wrap flex h-full flex-col justify-between gap-12">
          <div className="flex flex-col gap-10">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-col gap-3">
                <h2 style={display} className={h2}>
                  {t('closeTitle')}
                </h2>
                <p className="text-lg">{t('closeLead')}</p>
              </div>
              <Link href="/buscar" className="btn btn-primary self-start lg:self-auto">
                {t('primary')}
              </Link>
            </div>
            <p
              aria-hidden
              style={display}
              className="text-[21.5vw] leading-[0.85] font-bold tracking-[-0.05em] whitespace-nowrap lg:text-[20.6vw] xl:text-[296px]"
            >
              {BRAND}
              <span className="text-indigo dark:text-sun">.</span>
            </p>
          </div>
          <div className="grid gap-x-6 gap-y-4 border-t border-current/12 pt-6 text-sm lg:grid-cols-12">
            <nav className="flex flex-wrap gap-x-6 gap-y-2 lg:col-span-6">
              <Link href="/buscar" className="underline-offset-4 hover:underline">
                {ts('title')}
              </Link>
              <Link href="/favoritos" className="underline-offset-4 hover:underline">
                {t('how3Favorites')}
              </Link>
              <Link href="/privacidad" className="underline-offset-4 hover:underline">
                {tp('privacy')}
              </Link>
            </nav>
            <div className="flex flex-col gap-1 lg:col-span-5 lg:col-start-8">
              <span className="opacity-80">
                {BRAND} · {new Date().getFullYear()}
              </span>
              <Link href="/creditos" className="opacity-80 underline-offset-4 hover:underline">
                {t('credits')}
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  )
}
