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
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t('title')}</h1>
        <p className="max-w-prose rounded border-l-4 border-sun bg-sun/15 px-4 py-2 text-sm">
          {th('sampleNotice')}
        </p>
      </header>
      {/* useSearchParams needs a Suspense boundary for static rendering. */}
      <Suspense>
        <SearchWithMap />
      </Suspense>
    </main>
  )
}
