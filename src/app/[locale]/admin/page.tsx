import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { Manito } from '@/components/manito'
import { PageShell } from '@/components/page-shell'
import { signInHref } from '@/features/auth/next-path'
import { findDuplicates, type KnownOrg } from '@/features/admin/duplicates'
import { PublicCallCard, type PublicCallRow } from '@/features/admin/public-call-card'
import { ReportCard } from '@/features/admin/report-card'
import { ReviewCard, type PendingOrg } from '@/features/admin/review-card'
import { ClaimCard, type OpenClaim } from '@/features/claims/claim-card'
import { Link, redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getServerUser, userBackend } from '@/lib/backend/server'
import { buildPrivateMetadata } from '@/lib/seo'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/admin'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'admin' })
  return buildPrivateMetadata(t('title'))
}

export default async function AdminPage({ params, searchParams }: PageProps<'/[locale]/admin'>) {
  const locale = (await params).locale as Locale
  const { tab: wanted } = await searchParams
  const tab =
    wanted === 'reportes'
      ? 'reports'
      : wanted === 'convocatorias'
        ? 'calls'
        : wanted === 'solicitudes'
          ? 'claims'
          : 'organizations'
  const t = await getTranslations({ locale, namespace: 'admin' })
  const client = await userBackend(locale)
  const user = client && (await getServerUser())
  if (!client || !user)
    return redirect({
      href: signInHref(
        typeof wanted === 'string' ? `/admin?tab=${encodeURIComponent(wanted)}` : '/admin',
      ),
      locale,
    })
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('is_admin')
    .eq('user_id', user.id)
    .maybeSingle()
  if (profileError) throw new Error(`admin profile failed: ${profileError.code}`)
  if (!profile?.is_admin) notFound()
  const [orgsResult, knownResult, reportsResult, callsResult, claimsResult] = await Promise.all([
    client.rpc('pending_organizations'),
    client.rpc('admin_known_organizations'),
    client.rpc('admin_open_reports'),
    client.rpc('admin_public_calls'),
    client.rpc('admin_open_claims'),
  ])
  if (orgsResult.error) throw new Error(`pending organizations failed: ${orgsResult.error.code}`)
  // Only feeds a warning: without it, the organizations can still be reviewed.
  if (knownResult.error) console.error('[admin] known organizations failed', knownResult.error.code)
  if (reportsResult.error) throw new Error(`open reports failed: ${reportsResult.error.code}`)
  if (callsResult.error) throw new Error(`public calls failed: ${callsResult.error.code}`)
  if (claimsResult.error) throw new Error(`open claims failed: ${claimsResult.error.code}`)
  const orgs: PendingOrg[] = orgsResult.data
  const known: KnownOrg[] | null = knownResult.data
  const reports = reportsResult.data
  const calls: PublicCallRow[] = callsResult.data
  const claims: OpenClaim[] = claimsResult.data
  const tabs = [
    ['organizations', '/admin', t('tabs.organizations'), orgs.length],
    ['claims', '/admin?tab=solicitudes', t('tabs.claims'), claims.length],
    ['reports', '/admin?tab=reportes', t('tabs.reports'), reports.length],
    // Counts what needs attention: the calls hidden for lack of a review.
    ['calls', '/admin?tab=convocatorias', t('tabs.calls'), calls.filter((c) => !c.visible).length],
  ] as const
  const empty = (text: string) => (
    <div className="panel flex flex-col items-start gap-3 p-6 md:p-8">
      <Manito pose="saluda" className="w-36" />
      <p className="text-muted">{text}</p>
    </div>
  )

  return (
    <PageShell
      narrow
      title={t('title')}
      band={
        <nav aria-label={t('title')} className="flex flex-wrap gap-2">
          {tabs.map(([key, href, label, n]) => (
            <Link
              key={key}
              href={href}
              aria-current={key === tab ? 'page' : undefined}
              className={`btn btn-sm ${key === tab ? 'btn-primary' : 'btn-secondary'}`}
            >
              <span>{label}</span>
              <span
                className={`rounded-lg px-2 py-0.5 text-[13px] font-bold ${n > 0 ? 'bg-sun text-ink' : 'bg-soft text-foreground'}`}
              >
                {n}
              </span>
            </Link>
          ))}
        </nav>
      }
    >
      {tab === 'claims' ? (
        claims.length === 0 ? (
          empty(t('claimsEmpty'))
        ) : (
          <ul className="flex flex-col gap-6">
            {claims.map((c) => (
              <ClaimCard key={c.id} claim={c} />
            ))}
          </ul>
        )
      ) : tab === 'calls' ? (
        calls.length === 0 ? (
          empty(t('calls.empty'))
        ) : (
          <>
            <p className="panel mb-6 p-5">{t('calls.intro')}</p>
            <ul className="flex flex-col gap-6">
              {calls.map((c) => (
                <PublicCallCard key={c.id} call={c} />
              ))}
            </ul>
          </>
        )
      ) : tab === 'reports' ? (
        reports.length === 0 ? (
          empty(t('reports.empty'))
        ) : (
          <ul className="flex flex-col gap-6">
            {reports.map((g) => (
              <ReportCard key={`${g.target_type}:${g.target_id}`} group={g} />
            ))}
          </ul>
        )
      ) : orgs.length === 0 ? (
        empty(t('empty'))
      ) : (
        <ul className="flex flex-col gap-6">
          {orgs.map((org) => (
            <ReviewCard key={org.id} org={org} duplicates={known && findDuplicates(org, known)} />
          ))}
        </ul>
      )}
    </PageShell>
  )
}
