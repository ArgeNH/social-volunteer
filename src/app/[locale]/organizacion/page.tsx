import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { resubmitOrganization } from '@/features/organizations/actions'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { OrganizationForm } from '@/features/organizations/organization-form'
import { Link, redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import { BRAND } from '@/lib/brand'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/organizacion'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'organization' })
  return { title: `${t('panelTitle')} · ${BRAND}` }
}

export default async function OrganizationPage({ params }: PageProps<'/[locale]/organizacion'>) {
  const locale = (await params).locale as Locale
  const t = await getTranslations({ locale, namespace: 'organization' })
  const client = await userBackend(locale)
  if (!client) return redirect({ href: '/ingresar', locale })
  const org = await getMyOrganization(client)

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">{org?.name ?? t('panelTitle')}</h1>
      {!org ? (
        <section className="flex max-w-prose flex-col items-start gap-3">
          <p>{t('none')}</p>
          <Link href="/organizacion/registro" className="btn btn-primary">
            {t('registerCta')}
          </Link>
        </section>
      ) : (
        <>
          <section className="flex max-w-prose flex-col gap-1">
            <h2 className="text-xl font-bold">{t('statusTitle')}</h2>
            <p>
              <strong>{t(`status.${org.status}`)}</strong> — {t(`statusHelp.${org.status}`)}
            </p>
            {org.status === 'rejected' && org.rejection_reason && (
              <p>
                {t('reason')}: {org.rejection_reason}
              </p>
            )}
          </section>
          {org.status === 'rejected' && (
            <section className="flex flex-col gap-3">
              <h2 className="text-xl font-bold">{t('resubmitTitle')}</h2>
              <OrganizationForm action={resubmitOrganization} organization={org} />
            </section>
          )}
        </>
      )}
    </main>
  )
}
