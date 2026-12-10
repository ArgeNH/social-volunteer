import { useTranslations } from 'next-intl'

import { OpportunityCount } from '@/features/opportunities/opportunity-count'

export default function Home() {
  const t = useTranslations('home')
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-16">
      <h1 className="text-5xl font-bold tracking-tight">
        Cerca<span className="text-flag">.</span>
      </h1>
      <p className="max-w-prose text-lg">{t('lead')}</p>
      <OpportunityCount />
      <p className="rounded border-l-4 border-sun bg-sun/15 px-4 py-2 text-sm">
        {t('sampleNotice')}
      </p>
    </main>
  )
}
