import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { Manito } from '@/components/manito'
import { PageShell } from '@/components/page-shell'
import { ReviewCard } from '@/features/admin/review-card'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getServerUser, userBackend } from '@/lib/backend/server'
import { buildPrivateMetadata } from '@/lib/seo'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/admin'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'admin' })
  return buildPrivateMetadata(t('title'))
}

export default async function AdminPage({ params }: PageProps<'/[locale]/admin'>) {
  const locale = (await params).locale as Locale
  const t = await getTranslations({ locale, namespace: 'admin' })
  const client = await userBackend(locale)
  const user = client && (await getServerUser())
  if (!client || !user) return redirect({ href: '/ingresar', locale })
  const { data: profile } = await client
    .from('profiles')
    .select('is_admin')
    .eq('user_id', user.id)
    .maybeSingle()
  if (!profile?.is_admin) notFound()
  const { data: orgs, error } = await client.rpc('pending_organizations')
  if (error) throw new Error(`pending organizations failed: ${error.code}`)

  return (
    <PageShell narrow title={t('title')}>
      {orgs.length === 0 ? (
        <div className="sticker flex flex-col items-start gap-3 p-6 md:p-8">
          <Manito pose="saluda" className="w-36" />
          <p className="text-muted">{t('empty')}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-6">
          {orgs.map((org) => (
            <ReviewCard key={org.id} org={org} />
          ))}
        </ul>
      )}
    </PageShell>
  )
}
