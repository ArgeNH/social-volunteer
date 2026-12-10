import { getTranslations } from 'next-intl/server'

import credits from '../../../../public/landing/credits.json'

export default async function CreditsPage({ params }: PageProps<'/[locale]/creditos'>) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'landing' })
  return (
    <main className="wrap flex flex-1 flex-col gap-6 py-12">
      <h1 className="text-3xl font-medium">{t('creditsTitle')}</h1>
      <ul className="flex flex-col gap-3">
        {credits.photos.map((p) => (
          <li key={p.id}>
            <a href={p.page} rel="noopener noreferrer" className="underline underline-offset-2">
              {p.alt}
            </a>{' '}
            · {p.by} · {p.source} ·{' '}
            <a
              href={p.licenceUrl}
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              {p.licence}
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
