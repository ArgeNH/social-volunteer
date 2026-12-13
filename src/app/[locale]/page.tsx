import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { JsonLd } from '@/components/json-ld'
import { asLocale, CartelHome } from '@/features/landing/cartel-home'
import { buildOrganizationJsonLd, buildWebSiteJsonLd } from '@/lib/json-ld'
import { buildPublicMetadata } from '@/lib/seo'

// Revalidate landing counts and featured listings every 5 minutes.
export const revalidate = 300

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const locale = asLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'landing' })
  return buildPublicMetadata({
    locale,
    pathname: '',
    title: t('metaTitle'),
    description: t('metaDescription'),
    other: { 'page-type': 'software', 'site-kind': 'software' },
  })
}

export default async function Home({ params }: PageProps<'/[locale]'>) {
  const locale = asLocale((await params).locale)
  const tm = await getTranslations({ locale, namespace: 'meta' })
  const description = tm('description')
  return (
    <>
      <JsonLd data={buildOrganizationJsonLd({ description })} />
      <JsonLd data={buildWebSiteJsonLd({ locale, description })} />
      <CartelHome locale={locale} audience="vol" />
    </>
  )
}
