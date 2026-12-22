import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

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
    <main className="flex-1 bg-indigo text-white">
      <div className="wrap flex flex-wrap items-center gap-12 py-14">
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-5">
          <h1
            style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(48px, 7vw, 96px)' }}
            className="leading-[0.95] font-extrabold tracking-[-0.03em]"
          >
            {t('reset.hero')}
          </h1>
          {!value && (
            <p className="max-w-[26em] text-xl leading-[1.5] text-white/85">{t('reset.lead')}</p>
          )}
        </div>
        {/* The key drops the used form's state when asking for another link. */}
        <ResetPasswordForm key={value} token={value} next={safeNext(next)} />
      </div>
    </main>
  )
}
