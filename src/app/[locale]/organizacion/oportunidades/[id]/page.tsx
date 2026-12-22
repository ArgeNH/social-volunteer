import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { signInHref } from '@/features/auth/next-path'
import { getOpportunity } from '@/features/opportunities/get-opportunity'
import { PageShell } from '@/components/page-shell'
import { OpportunityForm } from '@/features/opportunities/opportunity-form'
import { scheduleFrom } from '@/features/opportunities/sessions'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import { buildPrivateMetadata } from '@/lib/seo'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/organizacion/oportunidades/[id]'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'opportunityForm' })
  return buildPrivateMetadata(t('editTitle'))
}

export default async function EditOpportunityPage({
  params,
}: PageProps<'/[locale]/organizacion/oportunidades/[id]'>) {
  const { locale: l, id } = await params
  const locale = l as Locale
  const t = await getTranslations({ locale, namespace: 'opportunityForm' })
  const to = await getTranslations({ locale, namespace: 'organization' })
  const client = await userBackend(locale)
  if (!client) return redirect({ href: signInHref(`/organizacion/oportunidades/${id}`), locale })
  const [org, opp] = await Promise.all([getMyOrganization(client), getOpportunity(client, id)])
  // Other organizations' published opportunities are readable too; only our own are editable.
  if (!org || opp?.org_id !== org.id) notFound()

  return (
    <PageShell back={{ href: '/organizacion', label: to('panelTitle') }} title={t('editTitle')}>
      <OpportunityForm opportunity={opp} schedule={scheduleFrom(opp.schedule_type, opp.sessions)} />
    </PageShell>
  )
}
