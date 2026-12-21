'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { decideClaim } from './actions'
import { emailMatchesSite, type claimErrorKey } from './schema'

import { Link } from '@/i18n/navigation'
import type { Database } from '@/lib/backend/types'

type Row = Database['public']['Functions']['admin_open_claims']['Returns'][number]
/** The generated type marks every returned column non-null. */
export type OpenClaim = Omit<Row, 'org_website' | 'message' | 'account_name' | 'legal_id'> & {
  org_website: string | null
  message: string | null
  account_name: string | null
  legal_id: string | null
}

export function ClaimCard({ claim }: { claim: OpenClaim }) {
  const t = useTranslations('claims')
  const ta = useTranslations('admin')
  const format = useFormatter()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<ReturnType<typeof claimErrorKey> | null>(null)
  const [pending, startTransition] = useTransition()
  const site = claim.org_website?.startsWith('https://') ? claim.org_website : null
  const matches = emailMatchesSite(claim.email, site)
  const decide = (choice: 'approved' | 'rejected') => {
    startTransition(async () => {
      const r = await decideClaim(claim.id, choice, reason)
      setError(r.ok ? null : r.error)
    })
  }
  const facts = [
    ['role_title', claim.role_title],
    ...(claim.legal_id ? [['legal_id', claim.legal_id] as const] : []),
    ['email', claim.email],
    ['account', [claim.account_name, claim.account_email].filter(Boolean).join(' · ')],
    [
      'date',
      format.dateTime(new Date(claim.created_at), {
        dateStyle: 'long',
        timeZone: 'America/Bogota',
      }),
    ],
  ] as const

  return (
    <li className="sticker flex flex-col gap-4 p-6">
      <div>
        <h2 className="text-2xl font-bold">
          <Link href={`/organizaciones/${claim.organization_id}`} className="underline">
            {claim.org_name}
          </Link>
        </h2>
        <p className="text-muted">{claim.org_city}</p>
        <p
          className={`mt-2 inline-block rounded-full px-3 py-0.5 text-sm font-semibold ${claim.kind === 'remove' ? 'bg-sun text-ink' : 'bg-soft text-foreground'}`}
        >
          {t(`kinds.${claim.kind}`)}
        </p>
      </div>
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_1fr]">
        {facts.map(([key, value]) => (
          <div key={key} className="contents">
            <dt className="text-sm text-muted">{t(`facts.${key}`)}</dt>
            <dd className="font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {claim.message && <p className="whitespace-pre-line">{claim.message}</p>}
      <div className="flex flex-col gap-2 rounded-xl border-l-4 border-sun bg-soft px-3 py-2 text-sm">
        <p>{t(matches ? 'domainMatches' : 'domainDiffers')}</p>
        <p>
          {t('confirmFirst')}{' '}
          {site && (
            <a
              href={site}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-link underline"
            >
              {t('officialSite')}
            </a>
          )}
        </p>
        {claim.kind === 'remove' && <p className="font-semibold">{t('removalWarning')}</p>}
      </div>
      {rejecting && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`claim-reason-${claim.id}`} className="text-sm font-semibold">
            {t('rejectReason')}
          </label>
          <textarea
            id={`claim-reason-${claim.id}`}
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
      {error && (
        <p role="alert" className="text-sm text-danger">
          {t(`decideErrors.${error}`)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {!rejecting && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              decide('approved')
            }}
            className="btn btn-sm btn-primary"
          >
            {claim.kind === 'remove' ? t('approveRemoval') : ta('approve')}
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
          {rejecting ? ta('confirmReject') : ta('reject')}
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
            {ta('cancel')}
          </button>
        )}
      </div>
    </li>
  )
}
