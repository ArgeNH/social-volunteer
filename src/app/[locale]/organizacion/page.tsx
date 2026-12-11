import type { Metadata } from 'next'
import { getFormatter, getTranslations } from 'next-intl/server'

import { OrgApplications } from '@/features/applications/org-applications'
import { StatusButtons } from '@/features/opportunities/status-buttons'
import { resubmitOrganization } from '@/features/organizations/actions'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { OrganizationForm } from '@/features/organizations/organization-form'
import { Link, redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import { BRAND } from '@/lib/brand'

// Timestamps come as "+00:00", not "Z": compare as dates, not strings.
function nextSession(sessions: { starts_at: string }[]): number | undefined {
  const now = Date.now()
  return sessions
    .map((s) => Date.parse(s.starts_at))
    .filter((ms) => ms > now)
    .sort((a, b) => a - b)[0]
}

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
  const to = await getTranslations({ locale, namespace: 'opportunityForm' })
  const format = await getFormatter({ locale })
  const { data: opps, error } = org
    ? await client
        .from('opportunities')
        .select('id, title, status, sessions:opportunity_sessions(starts_at)')
        .eq('org_id', org.id)
        .order('created_at', { ascending: false })
    : { data: [], error: null }
  if (error) throw new Error(`organization opportunities failed: ${error.code}`)
  const { data: apps, error: appsError } = org
    ? await client.rpc('org_applications', { p_org_id: org.id })
    : { data: [], error: null }
  if (appsError) throw new Error(`organization applications failed: ${appsError.code}`)
  const ta = await getTranslations({ locale, namespace: 'applications' })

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
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">{to('listTitle')}</h2>
              <Link href="/organizacion/oportunidades/nueva" className="btn btn-primary">
                {to('newTitle')}
              </Link>
            </div>
            {opps.length === 0 && <p>{to('empty')}</p>}
            {(['draft', 'published', 'closed'] as const).map((status) => {
              const group = opps.filter((o) => o.status === status)
              if (group.length === 0) return null
              return (
                <section key={status} className="flex flex-col gap-2">
                  <h3 className="font-bold">{to(`status.${status}`)}</h3>
                  <ul className="flex flex-col gap-3">
                    {group.map((o) => {
                      const next = nextSession(o.sessions)
                      return (
                        <li
                          key={o.id}
                          className="flex flex-col gap-2 rounded border border-current/40 p-4"
                        >
                          <p className="font-bold">{o.title}</p>
                          <p className="text-sm">
                            {next === undefined
                              ? to('noNextSession')
                              : to('nextSession', {
                                  date: format.dateTime(new Date(next), {
                                    dateStyle: 'full',
                                    timeStyle: 'short',
                                    timeZone: 'America/Bogota',
                                  }),
                                })}
                          </p>
                          <StatusButtons id={o.id} status={o.status} />
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </section>
          <section className="flex flex-col gap-4">
            <h2 className="text-xl font-bold">{ta('title')}</h2>
            <OrgApplications
              rows={apps.flatMap((a) =>
                a.status === 'pending' || a.status === 'approved'
                  ? [
                      {
                        id: a.id,
                        status: a.status,
                        when: format.dateTime(new Date(a.starts_at), {
                          dateStyle: 'full',
                          timeStyle: 'short',
                          timeZone: 'America/Bogota',
                        }),
                        opportunity: a.opportunity_title,
                        name: a.volunteer_name,
                        message: a.message,
                        email: a.volunteer_email,
                      },
                    ]
                  : [],
              )}
            />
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
