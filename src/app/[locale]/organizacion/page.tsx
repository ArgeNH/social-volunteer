import type { Metadata } from 'next'
import { getFormatter, getTranslations } from 'next-intl/server'

import { OrgApplications } from '@/features/applications/org-applications'
import { StatusButtons } from '@/features/opportunities/status-buttons'
import { resubmitOrganization } from '@/features/organizations/actions'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { OrganizationForm } from '@/features/organizations/organization-form'
import { PageShell } from '@/components/page-shell'
import { Link, redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import { buildPrivateMetadata } from '@/lib/seo'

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
  return buildPrivateMetadata(t('panelTitle'))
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

  const pill =
    org?.status === 'verified'
      ? 'bg-sun text-ink'
      : org?.status === 'rejected'
        ? 'bg-danger text-white dark:text-ink'
        : 'bg-white/15 text-white'
  const h2 = 'text-[28px] font-extrabold'
  const menu = 'inline-flex h-11 flex-none items-center rounded-full px-4 font-semibold'

  if (!org)
    return (
      <PageShell narrow title={t('panelTitle')}>
        <section className="sticker flex flex-col items-start gap-4 p-6 md:p-8">
          <p className="text-lg">{t('none')}</p>
          <Link href="/organizacion/registro" className="btn btn-primary">
            {t('registerCta')}
          </Link>
        </section>
      </PageShell>
    )

  return (
    <PageShell
      title={org.name}
      eyebrow={
        <p className={`self-start rounded-full px-3 py-1 text-sm font-semibold ${pill}`}>
          {t(`status.${org.status}`)} — {t(`statusHelp.${org.status}`)}
        </p>
      }
      actions={
        <Link href="/organizacion/oportunidades/nueva" className="btn btn-sun">
          + {to('newTitle')}
        </Link>
      }
    >
      <div className="sticker flex flex-wrap items-start gap-8 p-6">
        {/* Anchors, not tabs: every section stays on the page. */}
        <nav
          aria-label={t('panelTitle')}
          className="flex w-full gap-1.5 overflow-x-auto md:w-auto md:flex-[0_1_220px] md:flex-col"
        >
          <a href="#postulaciones" className={`${menu} bg-indigo text-white`}>
            {ta('title')}
          </a>
          <a href="#oportunidades" className={menu}>
            {to('listTitle')}
          </a>
          <a href="#estado" className={menu}>
            {t('statusTitle')}
          </a>
        </nav>
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-10">
          <section id="postulaciones" className="flex scroll-mt-4 flex-col gap-4">
            <h2 className={h2}>{ta('title')}</h2>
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
          <section id="oportunidades" className="flex scroll-mt-4 flex-col gap-4">
            <h2 className={h2}>{to('listTitle')}</h2>
            {opps.length === 0 && <p>{to('empty')}</p>}
            {(['draft', 'published', 'closed'] as const).map((status) => {
              const group = opps.filter((o) => o.status === status)
              if (group.length === 0) return null
              return (
                <section key={status} className="flex flex-col gap-2">
                  <h3 className="font-bold">{to(`status.${status}`)}</h3>
                  <ul className="flex flex-col">
                    {group.map((o) => {
                      const next = nextSession(o.sessions)
                      return (
                        <li
                          key={o.id}
                          className="flex flex-col gap-2 border-t-2 border-foreground py-4"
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
          <section id="estado" className="flex scroll-mt-4 flex-col gap-3">
            <h2 className={h2}>{t('statusTitle')}</h2>
            <p>
              <strong>{t(`status.${org.status}`)}</strong> — {t(`statusHelp.${org.status}`)}
            </p>
            {org.status === 'rejected' && org.rejection_reason && (
              <p>
                {t('reason')}: {org.rejection_reason}
              </p>
            )}
            {org.status === 'rejected' && (
              <>
                <h3 className="mt-4 text-xl font-bold">{t('resubmitTitle')}</h3>
                <OrganizationForm action={resubmitOrganization} organization={org} />
              </>
            )}
          </section>
        </div>
      </div>
    </PageShell>
  )
}
