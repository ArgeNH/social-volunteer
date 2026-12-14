import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { JsonLd } from '@/components/json-ld'
import { CartelHome } from '@/features/landing/cartel-home'
import { buildOrganizationJsonLd, buildWebSiteJsonLd } from '@/lib/json-ld'
import { buildPublicMetadata, resolveLocale } from '@/lib/seo'

// Revalidate landing counts and featured Opportunities every 5 minutes.
export const revalidate = 300

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/para-organizaciones'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'landing' })
  return buildPublicMetadata({
    locale,
    pathname: '/para-organizaciones',
    title: t('orgMetaTitle'),
    description: t('orgMetaDescription'),
  })
}

export default async function ForOrganizationsPage({
  params,
}: PageProps<'/[locale]/para-organizaciones'>) {
  const locale = resolveLocale((await params).locale)
  const tm = await getTranslations({ locale, namespace: 'meta' })
  const description = tm('description')
  return (
    <>
      <JsonLd data={buildOrganizationJsonLd({ description })} />
      <JsonLd data={buildWebSiteJsonLd({ locale, description })} />
      <CartelHome locale={locale} audience="org" />
    </>
  )
}
