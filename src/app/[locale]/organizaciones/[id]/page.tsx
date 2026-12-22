import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getFormatter, getTranslations } from 'next-intl/server'

import { PageShell } from '@/components/page-shell'
import { SocialLinkButton } from '@/components/social-icons'
import { ReviewList } from '@/features/reviews/review-list'
import { Link } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { publicBackend } from '@/lib/backend/public-server'
import { userBackend } from '@/lib/backend/server'
import { CAUSE_COLORS } from '@/lib/causes'
import { orgBadge } from '@/lib/org-badge'
import { isSeveralCities, isUndated } from '@/lib/public-call'
import { buildPublicMetadata } from '@/lib/seo'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function params(p: PageProps<'/[locale]/organizaciones/[id]'>['params']) {
  const { locale, id } = await p
  return { locale: routing.locales.includes(locale as Locale) ? (locale as Locale) : 'es', id }
}

async function loadOrganization(locale: Locale, id: string) {
  if (!UUID.test(id)) return null
  // Prefer userBackend when signed in so org members/admins can preview non-verified orgs;
  // RLS hides non-verified organizations from anonymous callers.
  const client = (await userBackend(locale)) ?? publicBackend(locale)
  const { data: org, error: orgError } = await client
    .from('organizations')
    .select(
      'id, name, description, city, region, website, socials, status, owner_user_id, is_sample',
    )
    .eq('id', id)
    .maybeSingle()
  if (orgError) throw new Error(`organization failed: ${orgError.code}`)
  if (!org) return null
  const { data: opps, error: oppsError } = await client
    .from('opportunities')
    .select(
      'id, title, cause, city, lat, is_remote, source_url, sessions:opportunity_sessions(starts_at)',
    )
    .eq('org_id', org.id)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
  if (oppsError) throw new Error(`organization opportunities failed: ${oppsError.code}`)
  const { data: reviews, error } = await client.rpc('organization_reviews', { p_org_id: org.id })
  if (error) throw new Error(`organization reviews failed: ${error.code}`)
  const now = Date.now()
  return {
    org,
    reviews,
    opps: opps.map((o) => ({
      ...o,
      nextMs: o.sessions
        .map((s) => Date.parse(s.starts_at))
        .filter((ms) => ms > now)
        .sort((a, b) => a - b)[0],
    })),
  }
}

export async function generateMetadata({
  params: p,
}: PageProps<'/[locale]/organizaciones/[id]'>): Promise<Metadata> {
  const { locale, id } = await params(p)
  const data = await loadOrganization(locale, id)
  if (data?.org.status !== 'verified') return {}
  return buildPublicMetadata({
    locale,
    pathname: `/organizaciones/${id}`,
    title: data.org.name,
    description: data.org.description.slice(0, 160),
  })
}

export default async function PublicOrganizationPage({
  params: p,
}: PageProps<'/[locale]/organizaciones/[id]'>) {
  const { locale, id } = await params(p)
  const data = await loadOrganization(locale, id)
  if (!data) notFound()

  const { org, opps, reviews } = data
  const badge = orgBadge(org)
  const t = await getTranslations({ locale, namespace: 'organization' })
  const to = await getTranslations({ locale, namespace: 'opportunity' })
  const tc = await getTranslations({ locale, namespace: 'causes' })
  const ts = await getTranslations({ locale, namespace: 'search' })
  const format = await getFormatter({ locale })

  const socials = Object.entries(
    org.socials && typeof org.socials === 'object' && !Array.isArray(org.socials)
      ? org.socials
      : {},
  ).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1].startsWith('https://'))

  return (
    <PageShell
      back={{ href: '/buscar', label: to('back') }}
      title={org.name}
      eyebrow={
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          {badge === 'verified' ? (
            <span className="rounded-full bg-sun px-3 py-1 text-ink">
              <span aria-hidden="true">✓</span> {to('verified')}
            </span>
          ) : (
            <span className="rounded-full bg-white/15 px-3 py-1 text-white">
              {org.is_sample
                ? ts('sample')
                : badge === 'unclaimed'
                  ? to('unclaimed')
                  : t(`status.${org.status}`)}
            </span>
          )}
          <span className="text-white/85">
            {org.city}, {org.region}
          </span>
        </p>
      }
      band={<p className="max-w-prose text-white/90">{org.description}</p>}
    >
      <div className="sticker flex flex-col gap-6 p-6 md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/15 pb-4">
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
          {badge === 'unclaimed' && (
            <Link
              href={`/organizaciones/${org.id}/administrar`}
              className="font-semibold text-link underline underline-offset-2"
            >
              {to('claimLink')}
            </Link>
          )}
          <span className="rounded-full bg-soft px-3 py-1 text-sm font-semibold">
            {t('activeOpportunities', { count: opps.length })}
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {opps.map((o) => {
            const { nextMs } = o
            return (
              <article
                key={o.id}
                className="lift flex flex-col overflow-hidden rounded-[20px] border-2 border-foreground bg-card shadow-[4px_4px_0_var(--foreground)]"
              >
                <div className="flex items-center justify-between gap-2 border-b border-foreground/15 bg-soft px-4 py-2 text-[13px] font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <span
                      aria-hidden
                      className="size-2.5 rounded-full"
                      style={{ background: CAUSE_COLORS[o.cause] }}
                    />
                    {tc(o.cause)}
                  </span>
                  <span className="text-muted">
                    {o.is_remote
                      ? ts('remote')
                      : isSeveralCities(o)
                        ? ts('severalCities')
                        : (o.city ?? org.city)}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <h2
                    className="text-xl leading-snug font-bold"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    <Link
                      href={`/voluntariados/${o.id}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {o.title}
                    </Link>
                  </h2>
                  {isUndated(o) && <p className="text-sm text-muted">{ts('undated')}</p>}
                  {nextMs !== undefined && (
                    <p className="text-sm text-muted">
                      {ts('next', {
                        date: format.dateTime(new Date(nextMs), {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          timeZone: 'America/Bogota',
                        }),
                      })}
                    </p>
                  )}
                  <div className="mt-auto pt-2">
                    <Link href={`/voluntariados/${o.id}`} className="btn btn-sm btn-primary">
                      {t('viewPublic')}
                    </Link>
                  </div>
                </div>
              </article>
            )
          })}

          <ReviewList locale={locale} reviews={reviews} />
        </div>
      </div>
    </PageShell>
  )
}
