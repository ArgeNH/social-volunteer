import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { registerOrganization } from '@/features/organizations/actions'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { OrganizationForm } from '@/features/organizations/organization-form'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import { BRAND } from '@/lib/brand'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/organizacion/registro'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'organization' })
  return { title: `${t('registerTitle')} · ${BRAND}` }
}

export default async function RegisterOrganizationPage({
  params,
}: PageProps<'/[locale]/organizacion/registro'>) {
  const locale = (await params).locale as Locale
  const t = await getTranslations({ locale, namespace: 'organization' })
  const client = await userBackend(locale)
  if (!client) return redirect({ href: '/ingresar', locale })
  // One organization per user: the panel is the place to see or fix it.
  if (await getMyOrganization(client)) return redirect({ href: '/organizacion', locale })

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{t('registerTitle')}</h1>
        <p className="max-w-prose">{t('registerIntro')}</p>
      </header>
      <OrganizationForm action={registerOrganization} />
    </main>
  )
}
