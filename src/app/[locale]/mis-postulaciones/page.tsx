import type { Metadata } from 'next'
import { getFormatter, getTranslations } from 'next-intl/server'

import { signInHref } from '@/features/auth/next-path'
import { MyApplications } from '@/features/applications/my-applications'
import { MyReviews } from '@/features/reviews/my-reviews'
import { MineTabs } from '@/components/mine-tabs'
import { PageShell } from '@/components/page-shell'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import { buildPrivateMetadata } from '@/lib/seo'

function isPast(iso: string): boolean {
  return Date.parse(iso) <= Date.now()
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/mis-postulaciones'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'applications' })
  return buildPrivateMetadata(t('mineTitle'))
}

export default async function MyApplicationsPage({
  params,
}: PageProps<'/[locale]/mis-postulaciones'>) {
  const locale = (await params).locale as Locale
  const t = await getTranslations({ locale, namespace: 'applications' })
  const client = await userBackend(locale)
  if (!client) return redirect({ href: signInHref('/mis-postulaciones'), locale })
  const format = await getFormatter({ locale })
  const { data, error } = await client.rpc('my_applications')
  if (error) throw new Error(`my applications failed: ${error.code}`)
  const reviews = await client.rpc('my_review_options')
  if (reviews.error) throw new Error(`my review options failed: ${reviews.error.code}`)

  return (
    <PageShell narrow title={t('mineTitle')} actions={<MineTabs current="applications" />}>
      <div className="flex flex-col gap-6">
        <MyApplications
          rows={data.map((a) => ({
            id: a.id,
            status: a.status,
            startsAt: a.starts_at,
            isPast: isPast(a.starts_at),
            when: format.dateTime(new Date(a.starts_at), {
              dateStyle: 'full',
              timeStyle: 'short',
              timeZone: 'America/Bogota',
            }),
            opportunityId: a.opportunity_id,
            opportunity: a.opportunity_title,
            org: a.org_name,
            hours: a.hours,
            cancelledBy:
              a.cancelled_by === 'organization' || a.cancelled_by === 'moderation'
                ? a.cancelled_by
                : null,
            isPublic: a.is_public,
          }))}
        />
        <MyReviews
          options={reviews.data.map((r) => ({
            orgId: r.organization_id,
            orgName: r.organization_name,
            rating: r.rating,
            comment: r.comment,
            hidden: r.hidden,
          }))}
        />
      </div>
    </PageShell>
  )
}
