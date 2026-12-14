'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { decideOrganization } from './actions'

import { SocialLinkButton } from '@/components/social-icons'
import type { Tables } from '@/lib/backend/types'

type Org = Tables<'organizations'>

export function ReviewCard({ org }: { org: Org }) {
  const t = useTranslations('admin')
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [failed, setFailed] = useState(false)
  const [pending, startTransition] = useTransition()
  const s = org.socials
  const socials = Object.entries(s && typeof s === 'object' && !Array.isArray(s) ? s : {}).filter(
    (e): e is [string, string] => typeof e[1] === 'string' && e[1].startsWith('https://'),
  )

  const decide = (decision: 'verified' | 'rejected') => {
    startTransition(async () => {
      const { ok } = await decideOrganization(org.id, decision, reason)
      setFailed(!ok)
    })
  }

  return (
    <li className="sticker flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold">{org.name}</h2>
          <p className="mt-1 text-sm text-muted">
            {t('legalId')}: <strong className="text-foreground">{org.legal_id}</strong> · {org.city}
            , {org.region}
          </p>
        </div>
      </div>

      <p className="whitespace-pre-line">{org.description}</p>

      {(Boolean(org.website?.startsWith('https://')) || socials.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {org.website && org.website.startsWith('https://') && (
            <SocialLinkButton
              href={org.website}
              platformKey="website"
              label={org.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
            />
          )}
          {socials.map(([k, v]) => (
            <SocialLinkButton key={k} href={v} platformKey={k} />
          ))}
        </div>
      )}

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
