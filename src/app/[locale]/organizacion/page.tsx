import type { Metadata } from 'next'
import { getFormatter, getTranslations } from 'next-intl/server'

import { Manito } from '@/components/manito'
import { CauseHand } from '@/components/cause-hand'
import { PageShell } from '@/components/page-shell'
import { SocialLinkButton } from '@/components/social-icons'
import { signInHref } from '@/features/auth/next-path'
import { OrgApplications } from '@/features/applications/org-applications'
import { OrgHours } from '@/features/applications/org-hours'
import { ReceiveApplications } from '@/features/opportunities/receive-applications'
import { StatusButtons } from '@/features/opportunities/status-buttons'
import { resubmitOrganization, updateOrganization } from '@/features/organizations/actions'
import { ClaimStatus } from '@/features/claims/claim-status'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { OrgPanelTabs } from '@/features/organizations/org-panel-tabs'
import { OrganizationForm } from '@/features/organizations/organization-form'
import { orgStatusPillClass } from '@/features/organizations/status-pill'
import { Link, redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getServerUser, userBackend } from '@/lib/backend/server'
import { buildPrivateMetadata } from '@/lib/seo'

interface SessionRow {
  id: string
  starts_at: string
  spots_total: number
}

// Timestamps come as "+00:00", not "Z": compare as dates, not strings.
function nextSession(sessions: SessionRow[]): SessionRow | undefined {
  const now = Date.now()
  return sessions
    .filter((s) => Date.parse(s.starts_at) > now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0]
}

function endedApproved<T extends { status: string; ends_at: string }>(apps: T[]): T[] {
  const now = Date.now()
  return apps.filter((a) => a.status === 'approved' && Date.parse(a.ends_at) <= now)
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/organizacion'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'organization' })
  return buildPrivateMetadata(t('panelTitle'))
}

export default async function OrganizationPage({
  params,
  searchParams,
}: PageProps<'/[locale]/organizacion'>) {
  const locale = (await params).locale as Locale
  const t = await getTranslations({ locale, namespace: 'organization' })
  const client = await userBackend(locale)
  // The reminder to confirm hours links straight to them.
  const toHours = (await searchParams).tab === 'horas'
  if (!client)
    return redirect({
      href: signInHref(toHours ? '/organizacion?tab=horas' : '/organizacion'),
      locale,
    })
  const org = await getMyOrganization(client)
  const user = org?.status === 'rejected' ? await getServerUser() : null
  const to = await getTranslations({ locale, namespace: 'opportunityForm' })
  const tc = await getTranslations({ locale, namespace: 'causes' })
  const format = await getFormatter({ locale })

  const { data: opps, error } = org
    ? await client
        .from('opportunities')
        .select(
          'id, title, cause, status, hidden_at, source_url, sessions:opportunity_sessions(id, starts_at, spots_total)',
        )
        .eq('org_id', org.id)
        .order('created_at', { ascending: false })
    : { data: [], error: null }
  if (error) throw new Error(`organization opportunities failed: ${error.code}`)

  const nextSessions = opps
    .map((o) => nextSession(o.sessions))
    .filter((s): s is SessionRow => Boolean(s))
  const { data: spotsData, error: spotsError } =
    nextSessions.length > 0
      ? await client.rpc('session_spots', { p_session_ids: nextSessions.map((s) => s.id) })
      : { data: [], error: null }
  if (spotsError) throw new Error(`session spots failed: ${spotsError.code}`)
  const approvedBySession = new Map(spotsData.map((r) => [r.session_id, r.approved]))

  const { data: apps, error: appsError } = org
    ? await client.rpc('org_applications', { p_org_id: org.id })
    : { data: [], error: null }
  if (appsError) throw new Error(`organization applications failed: ${appsError.code}`)

  const pill = orgStatusPillClass(org?.status, 'band')
  const cardPill = orgStatusPillClass(org?.status, 'card')

  if (!org) {
    // Someone who asked to manage a listed organization follows it from here.
    const { data: claims, error: claimsError } = await client
      .rpc('my_claims')
      .order('created_at', { ascending: false })
    if (claimsError) throw new Error(`claims failed: ${claimsError.code}`)
    const tClaims = await getTranslations({ locale, namespace: 'claims' })
    return (
      <PageShell narrow title={t('panelTitle')}>
        <section className="panel flex flex-col items-start gap-4 p-6 md:p-8">
          <Manito pose="saluda" className="w-36" />
          <p className="text-lg">{t('none')}</p>
          <Link href="/organizacion/registro" className="btn btn-primary">
            {t('registerCta')}
          </Link>
        </section>
        {claims.length > 0 && (
          <section className="mt-8 flex flex-col gap-4">
            <h2 className="text-2xl font-bold">{tClaims('mine')}</h2>
            <ul className="flex flex-col gap-4">
              {claims.map((c) => (
                <li key={c.id} className="panel flex flex-col gap-2 p-6">
                  <h3 className="text-xl font-bold">
                    <Link
                      href={`/organizaciones/${c.organization_id}/administrar`}
                      className="underline"
                    >
                      {c.org_name}
                    </Link>
                  </h3>
                  <ClaimStatus claim={c} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </PageShell>
    )
  }

  const pendingCount = apps.filter((a) => a.status === 'pending').length
  const hoursRows = endedApproved(apps)
  // The generated types say number/string, but unconfirmed hours come back null.
  const unconfirmedCount = hoursRows.filter((a) => (a.hours as number | null) === null).length
  const socials = Object.entries(
    org.socials && typeof org.socials === 'object' && !Array.isArray(org.socials)
      ? org.socials
      : {},
  ).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1].startsWith('https://'))

  const statusPill = (status: 'draft' | 'published' | 'closed') =>
    status === 'published'
      ? 'bg-forest text-white'
      : status === 'draft'
        ? 'bg-sun text-ink'
        : 'bg-soft text-foreground'

  return (
    <PageShell
      title={org.name}
      eyebrow={
        <p className={`self-start rounded-lg px-3 py-1 text-sm font-semibold ${pill}`}>
          {t(`status.${org.status}`)} — {t(`statusHelp.${org.status}`)}
        </p>
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {org.status === 'verified' && (
            <Link href={`/organizaciones/${org.id}`} className="btn btn-sm btn-secondary">
              {t('publicProfile')} ↗
            </Link>
          )}
          <Link href="/organizacion/oportunidades/nueva" className="btn btn-primary">
            + {to('newTitle')}
          </Link>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {org.status === 'pending' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-soft px-5 py-3.5 text-sm font-medium">
            <p>{t('pendingBanner')}</p>
            <span className="rounded-lg bg-sun px-3 py-1 text-[13px] font-bold text-ink">
              {t('status.pending')}
            </span>
          </div>
        )}
        {org.status === 'rejected' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-5 py-3.5 text-sm">
            <p>
              <strong className="text-danger">{t('status.rejected')}:</strong>{' '}
              {org.rejection_reason ?? t('statusHelp.rejected')}
            </p>
          </div>
        )}

        <OrgPanelTabs
          pendingCount={pendingCount}
          hoursCount={unconfirmedCount}
          opportunitiesCount={opps.length}
          defaultTab={
            org.status === 'rejected'
              ? 'profile'
              : toHours
                ? 'hours'
                : pendingCount > 0
                  ? 'applications'
                  : 'opportunities'
          }
          applications={
            <OrgApplications
              rows={apps.map((a) => ({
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
              }))}
            />
          }
          hours={
            <OrgHours
              rows={hoursRows.map((a) => ({
                id: a.id,
                when: format.dateTime(new Date(a.starts_at), {
                  dateStyle: 'full',
                  timeStyle: 'short',
                  timeZone: 'America/Bogota',
                }),
                opportunity: a.opportunity_title,
                name: a.volunteer_name,
                defaultHours:
                  Math.round((Date.parse(a.ends_at) - Date.parse(a.starts_at)) / 900_000) / 4,
                hours: a.hours,
              }))}
            />
          }
          opportunities={
            opps.length === 0 ? (
              <div className="flex flex-col items-start gap-3">
                <Manito pose="senala" className="w-36" />
                <p className="text-muted">{to('empty')}</p>
                <Link href="/organizacion/oportunidades/nueva" className="btn btn-primary">
                  + {to('newTitle')}
                </Link>
              </div>
            ) : (
              <ul className="flex flex-col gap-4">
                {opps.map((o) => {
                  const next = nextSession(o.sessions)
                  const used = next ? (approvedBySession.get(next.id) ?? 0) : 0
                  const pct =
                    next && next.spots_total > 0
                      ? Math.min(100, Math.round((used / next.spots_total) * 100))
                      : 0
                  return (
                    <li key={o.id} className="flex flex-col gap-3 rounded-2xl bg-background p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-[1_1_280px]">
                          <div className="mb-1.5 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-soft px-2.5 py-0.5 text-[13px] font-semibold">
                              <CauseHand cause={o.cause} icon className="h-7 flex-none" />
                              {tc(o.cause)}
                            </span>
                            <span
                              className={`rounded-lg px-2.5 py-0.5 text-[13px] font-semibold ${statusPill(o.status)}`}
                            >
                              {to(`status.${o.status}`)}
                            </span>
                            {o.hidden_at && (
                              <span className="rounded-lg bg-foreground px-2.5 py-0.5 text-[13px] font-semibold text-background">
                                {to('hiddenByModeration')}
                              </span>
                            )}
                          </div>
                          <h3
                            className="text-xl font-bold"
                            style={{ fontFamily: 'var(--font-display)' }}
                          >
                            {o.title}
                          </h3>
                          <p className="mt-1 text-sm text-muted">
                            {next === undefined
                              ? to('noNextSession')
                              : to('nextSession', {
                                  date: format.dateTime(new Date(next.starts_at), {
                                    dateStyle: 'full',
                                    timeStyle: 'short',
                                    timeZone: 'America/Bogota',
                                  }),
                                })}
                          </p>
                          {next && (
                            <div className="mt-3 max-w-xs">
                              <div className="mb-1 flex justify-between text-[13px] font-semibold">
                                <span>{t('spotsOccupied', { used, total: next.spots_total })}</span>
                                <span>{pct}%</span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full border border-foreground/15 bg-soft">
                                <div
                                  className="h-full rounded-full bg-accent"
                                  style={{ width: `${String(pct)}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                        <StatusButtons id={o.id} status={o.status} hidden={o.hidden_at !== null} />
                      </div>
                      {o.source_url && !o.hidden_at && (
                        <ReceiveApplications id={o.id} sourceUrl={o.source_url} />
                      )}
                    </li>
                  )
                })}
              </ul>
            )
          }
          profile={
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-2xl font-extrabold">{org.name}</h2>
                    <span className={`rounded-lg px-3 py-0.5 text-[13px] font-bold ${cardPill}`}>
                      {t(`status.${org.status}`)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {org.legal_id} · {org.city}, {org.region}
                  </p>
                </div>
                {org.status === 'verified' && (
                  <Link href={`/organizaciones/${org.id}`} className="btn btn-sm btn-secondary">
                    {t('publicProfile')} ↗
                  </Link>
                )}
              </div>
              <p className="max-w-prose whitespace-pre-line">{org.description}</p>
              {(Boolean(org.website?.startsWith('https://')) || socials.length > 0) && (
                <div className="flex flex-wrap gap-2">
                  {org.website && org.website.startsWith('https://') && (
                    <SocialLinkButton
                      href={org.website}
                      platformKey="website"
                      label={org.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                    />
                  )}
                  {socials.map(([key, url]) => (
                    <SocialLinkButton key={key} href={url} platformKey={key} />
                  ))}
                </div>
              )}
              {org.status === 'verified' && (
                <div className="border-t border-foreground/15 pt-5">
                  <h3 className="mb-4 text-xl font-bold">{t('editTitle')}</h3>
                  <OrganizationForm action={updateOrganization} organization={org} editing />
                </div>
              )}
              {org.status === 'rejected' && (
                <div className="border-t border-foreground/15 pt-5">
                  <h3 className="mb-4 text-xl font-bold">{t('resubmitTitle')}</h3>
                  <OrganizationForm
                    action={resubmitOrganization}
                    organization={org}
                    accountEmail={user?.email}
                  />
                </div>
              )}
            </div>
          }
        />
      </div>
    </PageShell>
  )
}
