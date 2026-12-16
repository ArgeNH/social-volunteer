import type { Metadata } from 'next'
import { getFormatter, getTranslations } from 'next-intl/server'

import { PrintButton } from '@/features/certificates/print-button'
import { routing, type Locale } from '@/i18n/routing'
import { publicBackend } from '@/lib/backend/public-server'
import { buildPrivateMetadata, localizedUrl } from '@/lib/seo'

const display = { fontFamily: 'var(--font-display)' }

async function params(p: PageProps<'/[locale]/verificar/[codigo]'>['params']) {
  const { locale, codigo } = await p
  return {
    locale: routing.locales.includes(locale as Locale) ? (locale as Locale) : 'es',
    code: decodeURIComponent(codigo),
  }
}

export async function generateMetadata({
  params: p,
}: PageProps<'/[locale]/verificar/[codigo]'>): Promise<Metadata> {
  const { locale } = await params(p)
  const t = await getTranslations({ locale, namespace: 'certificate' })
  return buildPrivateMetadata(t('title'))
}

export default async function VerifyCertificatePage({
  params: p,
}: PageProps<'/[locale]/verificar/[codigo]'>) {
  const { locale, code } = await params(p)
  const t = await getTranslations({ locale, namespace: 'certificate' })
  const format = await getFormatter({ locale })
  const { data, error } = await publicBackend(locale).rpc('verify_certificate', { p_code: code })
  if (error) throw new Error(`verify certificate failed: ${error.code}`)
  const cert = data[0]

  if (!cert)
    return (
      <main className="mx-auto w-full max-w-[816px] flex-1 px-6 py-16">
        <section className="sticker flex flex-col gap-3 p-6 md:p-8">
          <h1 style={display} className="text-3xl font-extrabold">
            {t('missingTitle')}
          </h1>
          <p>{t('missing', { code })}</p>
        </section>
      </main>
    )

  const day = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'long', timeZone: 'America/Bogota' })

  return (
    <main className="mx-auto flex w-full max-w-[816px] flex-1 flex-col gap-6 px-6 py-12 print:max-w-none print:p-0">
      <article className="sticker flex flex-col gap-5 p-5 text-center sm:p-8 md:p-12 print:border-0 print:shadow-none">
        <h1
          style={display}
          className="text-3xl font-extrabold tracking-[-0.02em] break-words sm:text-4xl"
        >
          {t('title')}
        </h1>
        <p className="text-muted">{t('statement')}</p>
        <p style={display} className="text-2xl font-bold break-words sm:text-3xl">
          {cert.volunteer_name}
        </p>
        <p>{t('gave', { hours: cert.total_hours })}</p>
        <p style={display} className="text-xl font-bold break-words sm:text-2xl">
          {cert.opportunity_title}
        </p>
        <p>
          {t('with')} <strong>{cert.org_name}</strong>
        </p>
        <div>
          <h2 className="font-semibold">{t('dates')}</h2>
          <ul>
            {cert.session_dates.map((d) => (
              <li key={d}>{day(d)}</li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-muted">{t('issued', { date: day(cert.issued_at) })}</p>
        <p className="text-sm">
          {t('code')}: <strong className="font-mono break-all">{cert.code}</strong>
        </p>
        <p className="text-[13px] text-muted break-all">
          {t('verifyAt', { url: localizedUrl(locale, `/verificar/${cert.code}`) })}
        </p>
      </article>
      <div className="self-center">
        <PrintButton />
      </div>
    </main>
  )
}
