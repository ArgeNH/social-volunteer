import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'

import { BRAND } from '@/lib/brand'

const SECTIONS = ['controller', 'data', 'purpose', 'rights', 'channel', 'age', 'transfer'] as const

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/privacidad'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'privacy' })
  return { title: `${t('title')} · ${BRAND}` }
}

export default async function PrivacyPage({ params }: PageProps<'/[locale]/privacidad'>) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'privacy' })
  const email = t('contactEmail')
  const mail = (chunks: ReactNode) => (
    <a href={`mailto:${email}`} className="font-bold underline underline-offset-2">
      {chunks}
    </a>
  )
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="text-sm opacity-80">{t('effective')}</p>
        <p className="max-w-prose">{t('intro')}</p>
      </header>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-1">
          <h2 className="text-xl font-bold">{t(`${s}Title`)}</h2>
          <p>{t.rich(s, { email, mail })}</p>
        </section>
      ))}
    </main>
  )
}
