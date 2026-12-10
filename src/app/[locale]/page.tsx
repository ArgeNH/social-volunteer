import { useTranslations } from 'next-intl'
import { Suspense } from 'react'

import { SearchWithMap } from '@/features/search/search-with-map'
import { BRAND } from '@/lib/brand'

export default function Home() {
  const t = useTranslations('home')
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          {BRAND}
          <span className="text-flag">.</span>
        </h1>
        <p className="text-xl font-bold">{t('tagline')}</p>
        <p className="max-w-prose text-lg">{t('lead')}</p>
        <p className="max-w-prose rounded border-l-4 border-sun bg-sun/15 px-4 py-2 text-sm">
          {t('sampleNotice')}
        </p>
      </header>
      {/* useSearchParams needs a Suspense boundary for static rendering. */}
      <Suspense>
        <SearchWithMap />
      </Suspense>
    </main>
  )
}
