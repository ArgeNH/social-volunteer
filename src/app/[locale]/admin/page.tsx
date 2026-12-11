import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { ReviewCard } from '@/features/admin/review-card'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getServerUser, userBackend } from '@/lib/backend/server'
import { BRAND } from '@/lib/brand'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/admin'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'admin' })
  return { title: `${t('title')} · ${BRAND}` }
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
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">{t('title')}</h1>
      {orgs.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {orgs.map((org) => (
            <ReviewCard key={org.id} org={org} />
          ))}
        </ul>
      )}
    </main>
  )
}
