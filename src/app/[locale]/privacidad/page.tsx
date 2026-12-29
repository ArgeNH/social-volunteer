import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'

import { PageShell } from '@/components/page-shell'
import { BRAND } from '@/lib/brand'
import { buildPublicMetadata, resolveLocale } from '@/lib/seo'

const SECTIONS = [
  'controller',
  'data',
  'purpose',
  'sharing',
  'providers',
  'rights',
  'channel',
  'age',
  'transfer',
] as const

// Amplify answers navigations to a fully static page with its HTML, which reloads the document.
export const revalidate = 300

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/privacidad'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'privacy' })
  return buildPublicMetadata({
    locale,
    pathname: '/privacidad',
    title: `${t('title')} · ${BRAND}`,
    description: t('intro'),
  })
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
    <PageShell narrow big title={t('title')} band={<p className="text-lg">{t('effective')}</p>}>
      <article className="panel flex flex-col gap-5 p-6 text-[17px] leading-[1.7] md:px-12 md:py-10">
        <p className="text-xl leading-[1.6]">{t('intro')}</p>
        {SECTIONS.map((s) => (
          <section key={s} className="flex flex-col gap-2 border-t-2 border-foreground pt-5">
            <h2 className="text-2xl font-extrabold">{t(`${s}Title`)}</h2>
            <p>{t.rich(s, { email, mail })}</p>
            {t.has(`${s}Items`) && (
              <ul className="flex list-disc flex-col gap-2 pl-5">
                {Object.keys(t.raw(`${s}Items`) as Record<string, string>).map((item) => (
                  <li key={item}>
                    {t.rich(`${s}Items.${item}`, { b: (chunks) => <strong>{chunks}</strong> })}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </article>
    </PageShell>
  )
}
