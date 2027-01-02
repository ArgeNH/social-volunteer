'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { decideOrganization } from './actions'
import { knownOrgState, type findDuplicates } from './duplicates'

import { SocialLinkButton } from '@/components/social-icons'
import { emailMatchesSite } from '@/features/claims/schema'
import { Link } from '@/i18n/navigation'
import type { Database } from '@/lib/backend/types'

type Row = Database['public']['Functions']['pending_organizations']['Returns'][number]
/** The generated type marks every returned column non-null. */
export type PendingOrg = Omit<
  Row,
  | 'website'
  | 'decided_at'
  | 'account_name'
  | 'account_email'
  | 'account_created_at'
  | 'contact_role'
  | 'contact_phone'
> & {
  website: string | null
  decided_at: string | null
  account_name: string | null
  account_email: string | null
  account_created_at: string | null
  /** Null in the ones registered before they were asked for. */
  contact_role: string | null
  contact_phone: string | null
}

export function ReviewCard({
  org,
  duplicates,
}: {
  org: PendingOrg
  /** Null when they could not be looked up. */
  duplicates: ReturnType<typeof findDuplicates> | null
}) {
  const t = useTranslations('admin')
  const tr = useTranslations('admin.organizationReview')
  const format = useFormatter()
  const [copyNotice, setCopyNotice] = useState<'copied' | 'copyFailed' | null>(null)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [failed, setFailed] = useState(false)
  const [pending, startTransition] = useTransition()
  const s = org.socials
  const socials = Object.entries(s && typeof s === 'object' && !Array.isArray(s) ? s : {}).filter(
    (e): e is [string, string] => typeof e[1] === 'string' && e[1].startsWith('https://'),
  )

  const site = org.website?.startsWith('https://') ? org.website : null
  const day = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'long', timeZone: 'America/Bogota' })
  const facts = [
    ['account', [org.account_name, org.account_email].filter(Boolean).join(' · ')],
    ['contactRole', org.contact_role ?? tr('notGiven')],
    [
      'contactPhone',
      org.contact_phone ? (
        <a
          key="phone"
          href={`tel:${org.contact_phone.replace(/[^+\d]/g, '')}`}
          className="text-link underline"
        >
          {org.contact_phone}
        </a>
      ) : (
        tr('notGiven')
      ),
    ],
    ['accountSince', org.account_created_at && day(org.account_created_at)],
    ['registered', day(org.created_at)],
  ] as const
  const repeated = (
    [
      ['sameNit', duplicates?.legalId ?? []],
      ['sameSite', duplicates?.site ?? []],
    ] as const
  ).filter(([, orgs]) => orgs.length > 0)
  const noLinks = !site && socials.length === 0

  const copyNit = async () => {
    try {
      await navigator.clipboard.writeText(org.legal_id)
      setCopyNotice('copied')
    } catch {
      setCopyNotice('copyFailed')
    }
  }
  const decide = (decision: 'verified' | 'rejected') => {
    startTransition(async () => {
      const { ok } = await decideOrganization(org.id, decision, reason)
      setFailed(!ok)
    })
  }

  return (
    <li className="panel flex flex-col gap-4 p-6">
      <div>
        <h2 className="text-2xl font-bold">{org.name}</h2>
        <p className="text-muted">
          {org.city}, {org.region}
        </p>
        {org.decided_at && (
          <p className="mt-2 inline-block rounded-lg bg-sun px-3 py-0.5 text-sm font-semibold text-ink">
            {tr('resubmitted')}
          </p>
        )}
      </div>

      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_1fr]">
        {facts.map(([key, value]) => (
          <div key={key} className="contents">
            <dt className="text-sm text-muted">{tr(key)}</dt>
            <dd className="font-semibold break-words">{value}</dd>
          </div>
        ))}
        <div className="contents">
          <dt className="text-sm text-muted">{t('legalId')}</dt>
          <dd className="font-semibold break-words">{org.legal_id}</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void copyNit()} className="btn btn-sm btn-secondary">
            {tr('copyNit')}
          </button>
          <a
            href="https://www.rues.org.co/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm btn-secondary"
          >
            {tr('openRues')}
          </a>
          <p role="status" className="text-sm text-muted">
            {copyNotice && tr(copyNotice)}
          </p>
        </div>
        <p className="text-sm text-muted">{tr('ruesHelp')}</p>
      </div>

      <p className="whitespace-pre-line">{org.description}</p>

      {!noLinks && (
        <div className="flex flex-wrap gap-2">
          {site && (
            <SocialLinkButton
              href={site}
              platformKey="website"
              label={site.replace(/^https?:\/\//, '').replace(/\/$/, '')}
            />
          )}
          {socials.map(([k, v]) => (
            <SocialLinkButton key={k} href={v} platformKey={k} />
          ))}
        </div>
      )}

      {(repeated.length > 0 || noLinks || !duplicates) && (
        <ul className="flex flex-col gap-2 rounded-xl bg-soft px-3 py-2 text-sm">
          {repeated.map(([key, orgs]) => (
            <li key={key}>
              <strong className="rounded-lg bg-sun px-2 py-0.5 text-ink">{tr(key)}</strong>{' '}
              {orgs.map((o, i) => (
                <span key={o.id}>
                  {i > 0 && ', '}
                  {/* Only the page of a verified one is public. */}
                  {o.status === 'verified' ? (
                    <Link href={`/organizaciones/${o.id}`} className="underline">
                      {o.name}
                    </Link>
                  ) : (
                    o.name
                  )}{' '}
                  ({tr(`known.${knownOrgState(o)}`)})
                </span>
              ))}
            </li>
          ))}
          {noLinks && <li className="font-semibold">{tr('noLinks')}</li>}
          {!duplicates && <li className="font-semibold">{tr('notCompared')}</li>}
        </ul>
      )}

      <div className="flex flex-col gap-2 rounded-xl bg-soft px-3 py-2 text-sm">
        {site && org.account_email && (
          <p>{tr(emailMatchesSite(org.account_email, site) ? 'domainMatches' : 'domainDiffers')}</p>
        )}
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 font-semibold">{tr('checklist')}</legend>
          {(['nit', 'links', 'contact'] as const).map((key) => (
            <label key={key} className="flex items-center gap-2 py-1">
              <input type="checkbox" className="size-4 accent-accent" />
              {tr(`checks.${key}`)}
            </label>
          ))}
        </fieldset>
      </div>

      {rejecting && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`reason-${org.id}`} className="text-sm font-semibold">
            {t('reason')}
          </label>
          <textarea
            id={`reason-${org.id}`}
            required
            maxLength={500}
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
            }}
            className="field-input min-h-24"
          />
        </div>
      )}
      {failed && (
        <p role="alert" className="text-sm text-danger">
          {t('error')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {!rejecting && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              decide('verified')
            }}
            className="btn btn-sm btn-primary"
          >
            {t('approve')}
          </button>
        )}
        <button
          type="button"
          disabled={pending || (rejecting && !reason.trim())}
          onClick={() => {
            if (rejecting) decide('rejected')
            else setRejecting(true)
          }}
          className={`btn btn-sm ${rejecting ? 'btn-danger' : 'btn-secondary'}`}
        >
          {rejecting ? t('confirmReject') : t('reject')}
        </button>
        {rejecting && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setRejecting(false)
              setReason('')
            }}
            className="btn btn-sm btn-ghost"
          >
            {t('cancel')}
          </button>
        )}
      </div>
    </li>
  )
}
