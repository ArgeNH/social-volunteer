import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { PageShell } from '@/components/page-shell'
import { UnsubscribeForm } from '@/features/digest/unsubscribe-form'
import { verifyUnsubscribeToken } from '@/features/digest/unsubscribe-token'
import { buildPrivateMetadata, resolveLocale } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale: resolveLocale(locale), namespace: 'digestUnsubscribe' })
  return buildPrivateMetadata(t('title'))
}

export default async function DigestUnsubscribePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ token?: string | string[] }>
}) {
  const { locale } = await params
  const t = await getTranslations({ locale: resolveLocale(locale), namespace: 'digestUnsubscribe' })
  const sp = await searchParams
  const token = (Array.isArray(sp.token) ? sp.token[0] : sp.token) ?? ''
  // Only checked here: mail filters open links, so opening this page must not change anything.
  const valid = verifyUnsubscribeToken(token, process.env.JOB_SECRET ?? '') !== null

  return (
    <PageShell title={t('title')} narrow>
      <UnsubscribeForm token={valid ? token : null} />
    </PageShell>
  )
}
