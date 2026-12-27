import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { PageShell } from '@/components/page-shell'
import { signInHref } from '@/features/auth/next-path'
import { NewOpportunity } from '@/features/opportunities/new-opportunity'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import { buildPrivateMetadata } from '@/lib/seo'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/organizacion/oportunidades/nueva'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'opportunityForm' })
  return buildPrivateMetadata(t('newTitle'))
}

export default async function NewOpportunityPage({
  params,
}: PageProps<'/[locale]/organizacion/oportunidades/nueva'>) {
  const locale = (await params).locale as Locale
  const t = await getTranslations({ locale, namespace: 'opportunityForm' })
  const to = await getTranslations({ locale, namespace: 'organization' })
  const client = await userBackend(locale)
  if (!client) return redirect({ href: signInHref('/organizacion/oportunidades/nueva'), locale })
  const org = await getMyOrganization(client)
  if (!org) return redirect({ href: '/organizacion', locale })

  return (
    <PageShell back={{ href: '/organizacion', label: to('panelTitle') }} title={t('newTitle')}>
      <NewOpportunity canImport={org.status === 'verified'} />
    </PageShell>
  )
}
