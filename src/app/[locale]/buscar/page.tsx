import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'

import { loadInitialSearch, type InitialSearchData } from '@/features/search/initial-search'
import { SearchSkeleton } from '@/features/search/search-skeleton'
import { SearchWithMap } from '@/features/search/search-with-map'
import { publicBackend } from '@/lib/backend/public-server'
import { BRAND } from '@/lib/brand'
import { buildSearchMetadata, hasSearchQueryParams, resolveLocale } from '@/lib/seo'

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<'/[locale]/buscar'>): Promise<Metadata> {
  const [{ locale: rawLocale }, rawSearchParams] = await Promise.all([params, searchParams])
  const locale = resolveLocale(rawLocale)
  const [t, th] = await Promise.all([
    getTranslations({ locale, namespace: 'search' }),
    getTranslations({ locale, namespace: 'home' }),
  ])
  return buildSearchMetadata({
    locale,
    title: `${t('title')} · ${BRAND}`,
    description: th('lead'),
    isFiltered: hasSearchQueryParams(rawSearchParams),
  })
}

export default async function SearchPage({ params, searchParams }: PageProps<'/[locale]/buscar'>) {
  const [{ locale: rawLocale }, rawSearchParams] = await Promise.all([params, searchParams])
  const locale = resolveLocale(rawLocale)
  const [t, th] = await Promise.all([
    getTranslations({ locale, namespace: 'search' }),
    getTranslations({ locale, namespace: 'home' }),
  ])

  let initial: InitialSearchData | undefined
  try {
    initial = await loadInitialSearch(publicBackend(locale), rawSearchParams)
  } catch {
    initial = undefined
  }

  const title = t('question')
  const notice = th('sampleNotice')

  return (
    // useSearchParams needs a Suspense boundary; provide a height-reserving skeleton against CLS.
    <Suspense fallback={<SearchSkeleton title={title} notice={notice} />}>
      <SearchWithMap title={title} notice={notice} initial={initial} />
    </Suspense>
  )
}
