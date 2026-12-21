'use client'

import { useTranslations } from 'next-intl'

import { PageShell } from '@/components/page-shell'
import { Link } from '@/i18n/navigation'

export default function ErrorPage({ retry }: { retry: () => void }) {
  const t = useTranslations('errorPage')
  return (
    <PageShell narrow title={t('title')}>
      <div role="alert" className="sticker flex flex-col items-start gap-4 p-6 md:p-8">
        <p className="text-lg">{t('body')}</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" onClick={retry}>
            {t('retry')}
          </button>
          <Link href="/buscar" className="btn btn-secondary">
            {t('search')}
          </Link>
        </div>
      </div>
    </PageShell>
  )
}
