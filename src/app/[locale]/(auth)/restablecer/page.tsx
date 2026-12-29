import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { PageShell } from '@/components/page-shell'
import { safeNext } from '@/features/auth/next-path'
import { ResetPasswordForm } from '@/features/auth/reset-password-form'
import { buildPrivateMetadata, resolveLocale } from '@/lib/seo'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/restablecer'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'auth' })
  return buildPrivateMetadata(t('reset.title'))
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[]; next?: string | string[] }>
}) {
  const t = await getTranslations('auth')
  const { token, next } = await searchParams
  const value = typeof token === 'string' ? token : ''
  return (
    <PageShell
      narrow
      big
      title={t('reset.hero')}
      band={!value && <p className="max-w-[26em] text-xl leading-[1.5]">{t('reset.lead')}</p>}
    >
      {/* The key drops the used form's state when asking for another link. */}
      <ResetPasswordForm key={value} token={value} next={safeNext(next)} />
    </PageShell>
  )
}
