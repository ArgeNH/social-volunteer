import type { Metadata } from 'next'
import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'

import { SearchWithMap } from '@/features/search/search-with-map'
import { BRAND } from '@/lib/brand'
import { buildPublicMetadata, resolveLocale } from '@/lib/seo'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/buscar'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'search' })
  const th = await getTranslations({ locale, namespace: 'home' })
  return buildPublicMetadata({
    locale,
    pathname: '/buscar',
    title: `${t('title')} · ${BRAND}`,
    description: th('lead'),
  })
}

export default function SearchPage() {
  const t = useTranslations('search')
  const th = useTranslations('home')
  return (
    // useSearchParams needs a Suspense boundary for static rendering.
    <Suspense>
      <SearchWithMap title={t('question')} notice={th('sampleNotice')} />
    </Suspense>
  )
}
