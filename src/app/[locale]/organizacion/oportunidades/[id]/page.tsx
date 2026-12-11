import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getOpportunity } from '@/features/opportunities/get-opportunity'
import { OpportunityForm } from '@/features/opportunities/opportunity-form'
import { scheduleFrom } from '@/features/opportunities/sessions'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import { BRAND } from '@/lib/brand'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/organizacion/oportunidades/[id]'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'opportunityForm' })
  return { title: `${t('editTitle')} · ${BRAND}` }
}

export default async function EditOpportunityPage({
  params,
}: PageProps<'/[locale]/organizacion/oportunidades/[id]'>) {
  const { locale: l, id } = await params
  const locale = l as Locale
  const t = await getTranslations({ locale, namespace: 'opportunityForm' })
  const client = await userBackend(locale)
  if (!client) return redirect({ href: '/ingresar', locale })
  const [org, opp] = await Promise.all([getMyOrganization(client), getOpportunity(client, id)])
  // Other organizations' published opportunities are readable too; only our own are editable.
  if (!org || opp?.org_id !== org.id) notFound()

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">{t('editTitle')}</h1>
      <OpportunityForm opportunity={opp} schedule={scheduleFrom(opp.schedule_type, opp.sessions)} />
    </main>
  )
}
