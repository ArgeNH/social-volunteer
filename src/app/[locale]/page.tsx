import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { asLocale, CartelHome } from '@/features/landing/cartel-home'

// Revalidate landing counts and featured listings every 5 minutes.
export const revalidate = 300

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

export default async function Home({ params }: PageProps<'/[locale]'>) {
  return <CartelHome locale={asLocale((await params).locale)} audience="vol" />
}
