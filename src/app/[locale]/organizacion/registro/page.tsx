import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { PageShell } from '@/components/page-shell'
import { registerOrganization } from '@/features/organizations/actions'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { OrganizationForm } from '@/features/organizations/organization-form'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import { buildPrivateMetadata } from '@/lib/seo'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/organizacion/registro'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'organization' })
  return buildPrivateMetadata(t('registerTitle'))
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
    <PageShell
      narrow
      back={{ href: '/organizacion', label: t('panelTitle') }}
      title={t('registerTitle')}
      band={<p className="max-w-prose text-lg text-white/85">{t('registerIntro')}</p>}
    >
      <div className="sticker px-6 pt-6 pb-7 md:px-7">
        <OrganizationForm action={registerOrganization} />
      </div>
    </PageShell>
  )
}
