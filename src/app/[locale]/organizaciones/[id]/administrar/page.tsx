import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { z } from 'zod'

import { PageShell } from '@/components/page-shell'
import { ClaimForm } from '@/features/claims/claim-form'
import { ClaimStatus } from '@/features/claims/claim-status'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { Link, redirect } from '@/i18n/navigation'
import { userBackend } from '@/lib/backend/server'
import { buildPrivateMetadata, resolveLocale } from '@/lib/seo'

type Props = PageProps<'/[locale]/organizaciones/[id]/administrar'>

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({
    locale: resolveLocale((await params).locale),
    namespace: 'claims',
  })
  return buildPrivateMetadata(t('title'))
}

export default async function ClaimOrganizationPage({ params }: Props) {
  const { locale: rawLocale, id } = await params
  const locale = resolveLocale(rawLocale)
  if (!z.uuid().safeParse(id).success) notFound()
  const t = await getTranslations({ locale, namespace: 'claims' })
  const client = await userBackend(locale)
  if (!client)
    return redirect({
      href: { pathname: '/ingresar', query: { next: `/organizaciones/${id}/administrar` } },
      locale,
    })
  const [{ data: org, error }, mine, { data: claims, error: claimsError }] = await Promise.all([
    client
      .from('organizations')
      .select('id, name, status, owner_user_id, is_sample')
      .eq('id', id)
      .maybeSingle(),
    getMyOrganization(client),
    client
      .from('organization_claims')
      .select('id, status, reason')
      .eq('organization_id', id)
      .order('created_at', { ascending: false })
      .limit(1),
  ])
  if (error) throw new Error(`organization failed: ${error.code}`)
  if (claimsError) throw new Error(`claims failed: ${claimsError.code}`)
  if (org?.status !== 'verified' || org.is_sample) notFound()
  const last = claims[0]
  const panel = (
    <Link href="/organizacion" className="btn btn-primary self-start">
      {t('goToPanel')}
    </Link>
  )

  return (
    <PageShell
      narrow
      back={{ href: `/organizaciones/${org.id}`, label: org.name }}
      title={t('title')}
      band={<p className="max-w-prose text-lg text-white/85">{t('intro', { org: org.name })}</p>}
    >
      <div className="sticker flex flex-col gap-6 px-6 pt-6 pb-7 md:px-7">
        {mine?.id === org.id ? (
          <>
            <p>{t('yours')}</p>
            {panel}
          </>
        ) : (
          <>
            {last && <ClaimStatus claim={last} />}
            {org.owner_user_id !== null ? (
              <p>{t('errors.not_claimable')}</p>
            ) : last?.status === 'pending' ? null : mine ? (
              <>
                <p>{t('errors.has_organization')}</p>
                {panel}
              </>
            ) : (
              <>
                {last && <h2 className="text-2xl font-bold">{t('again')}</h2>}
                <ClaimForm organizationId={org.id} />
              </>
            )}
          </>
        )}
      </div>
    </PageShell>
  )
}
