import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { Manito } from '@/components/manito'
import { PageShell } from '@/components/page-shell'
import { unsubscribeFromDigest } from '@/features/digest/unsubscribe'
import { Link } from '@/i18n/navigation'
import { adminBackend } from '@/lib/backend/admin'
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
  const rawToken = Array.isArray(sp.token) ? sp.token[0] : sp.token

  const result = await unsubscribeFromDigest(rawToken, {
    db: adminBackend(),
    secret: process.env.JOB_SECRET ?? '',
  })

  const heading = result.ok
    ? t('confirmedHeading')
    : result.reason === 'error'
      ? t('errorHeading')
      : t('invalidHeading')
  const body = result.ok
    ? t('confirmedBody')
    : result.reason === 'error'
      ? t('errorBody')
      : t('invalidBody')

  return (
    <PageShell title={t('title')} narrow>
      <div className="sticker flex flex-col items-start gap-5 bg-card p-6 sm:p-8">
        {result.ok && <Manito pose="saluda" className="w-[88px]" />}
        <h2
          style={{ fontFamily: 'var(--font-display)' }}
          className="text-2xl font-extrabold text-foreground sm:text-3xl"
        >
          {heading}
        </h2>
        <p className="text-base leading-relaxed text-muted">{body}</p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/buscar" className="btn btn-primary">
            {t('explore')}
          </Link>
          <Link href="/perfil" className="btn btn-secondary">
            {t('goToProfile')}
          </Link>
        </div>
      </div>
    </PageShell>
  )
}
