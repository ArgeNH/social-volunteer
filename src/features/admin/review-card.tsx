'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { decideOrganization } from './actions'

import type { Tables } from '@/lib/backend/types'

type Org = Tables<'organizations'>

// Stored by the owner, so only https links become anchors.
function ExtLink({ href, label }: { href: string; label: string }) {
  return href.startsWith('https://') ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
      {label}
    </a>
  ) : (
    <span>{href}</span>
  )
}

export function ReviewCard({ org }: { org: Org }) {
  const t = useTranslations('admin')
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [failed, setFailed] = useState(false)
  const [pending, startTransition] = useTransition()
  const s = org.socials
  const socials = Object.entries(s && typeof s === 'object' && !Array.isArray(s) ? s : {}).filter(
    (e): e is [string, string] => typeof e[1] === 'string',
  )
  const btn =
    'rounded px-4 py-2 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flag disabled:opacity-60'

  const decide = (decision: 'verified' | 'rejected') => {
    startTransition(async () => {
      const { ok } = await decideOrganization(org.id, decision, reason)
      setFailed(!ok)
    })
  }

  return (
    <li className="flex flex-col gap-3 rounded border border-current/40 p-4">
      <h2 className="text-xl font-bold">{org.name}</h2>
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_1fr]">
        <dt className="font-bold">{t('legalId')}</dt>
        <dd>{org.legal_id}</dd>
        <dt className="font-bold">{t('place')}</dt>
        <dd>
          {org.city}, {org.region}
        </dd>
        <dt className="font-bold">{t('website')}</dt>
        <dd>{org.website ? <ExtLink href={org.website} label={org.website} /> : '—'}</dd>
        <dt className="font-bold">{t('socials')}</dt>
        <dd className="flex flex-wrap gap-x-3">
          {socials.length ? socials.map(([k, v]) => <ExtLink key={k} href={v} label={k} />) : '—'}
        </dd>
        <dt className="font-bold">{t('description')}</dt>
        <dd className="whitespace-pre-line">{org.description}</dd>
      </dl>
      {rejecting && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`reason-${org.id}`}>{t('reason')}</label>
          <textarea
            id={`reason-${org.id}`}
            required
            maxLength={500}
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
            }}
            className="w-full rounded border border-current/40 bg-transparent px-3 py-2 focus-visible:outline-2 focus-visible:outline-flag"
          />
        </div>
      )}
      {failed && (
        <p role="alert" className="text-flag">
          {t('error')}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {!rejecting && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              decide('verified')
            }}
            className={`${btn} bg-ink text-sun dark:bg-sun dark:text-ink`}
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
          className={`${btn} border border-current`}
        >
          {rejecting ? t('confirmReject') : t('reject')}
        </button>
      </div>
    </li>
  )
}
