import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { Manito } from '@/components/manito'
import { PageShell } from '@/components/page-shell'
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
    <PageShell
      narrow
      big
      title={t('signIn.hero')}
      band={<p className="max-w-[26em] text-xl leading-[1.5]">{t('signIn.lead')}</p>}
    >
      <div className="flex items-center gap-12">
        <AuthForm mode="signIn" next={next} />
        <Manito pose="saluda" className="hidden min-w-0 flex-1 md:block" />
      </div>
    </PageShell>
  )
}
