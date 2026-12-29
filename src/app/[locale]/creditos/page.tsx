import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import credits from '../../../../public/landing/credits.json'

import { PageShell } from '@/components/page-shell'
import { BRAND } from '@/lib/brand'
import { buildPublicMetadata, resolveLocale } from '@/lib/seo'

// Amplify answers navigations to a fully static page with its HTML, which reloads the document.
export const revalidate = 300

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/creditos'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'landing' })
  const tm = await getTranslations({ locale, namespace: 'meta' })
  return buildPublicMetadata({
    locale,
    pathname: '/creditos',
    title: `${t('creditsTitle')} · ${BRAND}`,
    description: tm('description'),
  })
}

export default async function CreditsPage({ params }: PageProps<'/[locale]/creditos'>) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'landing' })
  return (
    <PageShell narrow big title={t('creditsTitle')}>
      <ul className="panel flex flex-col gap-0 p-6 text-[17px] leading-[1.7] md:px-12 md:py-10">
        {credits.photos.map((p) => (
          <li key={p.id} className="border-t-2 border-foreground py-4 first:border-t-0 first:pt-0">
            <a href={p.page} rel="noopener noreferrer" className="underline underline-offset-2">
              {p.alt}
            </a>{' '}
            · {p.by} · {p.source} ·{' '}
            <a
              href={p.licenceUrl}
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              {p.licence}
            </a>
            . {t('creditsChanged')}
          </li>
        ))}
      </ul>
    </PageShell>
  )
}
