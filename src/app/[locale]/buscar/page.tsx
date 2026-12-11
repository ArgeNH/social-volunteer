import type { Metadata } from 'next'
import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'

import { SearchWithMap } from '@/features/search/search-with-map'
import { BRAND } from '@/lib/brand'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/buscar'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'search' })
  return { title: `${t('title')} · ${BRAND}` }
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
