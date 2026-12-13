import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { asLocale, CartelHome } from '@/features/landing/cartel-home'
import { buildPublicMetadata } from '@/lib/seo'

// Revalidate landing counts and featured listings every 5 minutes.
export const revalidate = 300

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/para-organizaciones'>): Promise<Metadata> {
  const locale = asLocale((await params).locale)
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
  return <CartelHome locale={asLocale((await params).locale)} audience="org" />
}
