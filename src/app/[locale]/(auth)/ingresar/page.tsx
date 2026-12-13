import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { Manito } from '@/components/manito'
import { AuthForm } from '@/features/auth/auth-form'
import { safeNext } from '@/features/auth/next-path'
import { buildPrivateMetadata, resolveLocale } from '@/lib/seo'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/ingresar'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'auth' })
  return buildPrivateMetadata(t('signIn.title'))
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>
}) {
  const t = await getTranslations('auth')
  const next = safeNext((await searchParams).next)
  return (
    <main className="flex-1 bg-indigo text-white">
      <div className="wrap flex flex-wrap items-center gap-12 py-14">
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-5">
          <Manito pose="saluda" className="w-28 md:w-40" />
          <h1
            style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(48px, 7vw, 96px)' }}
            className="leading-[0.95] font-extrabold tracking-[-0.03em]"
          >
            {t('signIn.hero')}
          </h1>
          <p className="max-w-[26em] text-xl leading-[1.5] text-white/85">{t('signIn.lead')}</p>
        </div>
        <AuthForm mode="signIn" next={next} />
      </div>
    </main>
  )
}
