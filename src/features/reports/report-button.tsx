'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState, type SyntheticEvent } from 'react'

import { useSession } from '@/features/auth/use-session'
import { Link } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'
import type { Enums } from '@/lib/backend/types'

const REASONS = [
  'scam',
  'false_info',
  'inappropriate',
  'other',
] as const satisfies Enums<'report_reason'>[]

/** Lets a signed-in user report a target once; visitors are sent to sign in. */
export function ReportButton({
  targetType,
  targetId,
}: {
  targetType: Enums<'report_target'>
  targetId: string
}) {
  const t = useTranslations('reports')
  const locale = useLocale() as 'es' | 'en'
  const { status } = useSession()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<Enums<'report_reason'>>('scam')
  const [details, setDetails] = useState('')
  const [result, setResult] = useState<'sent' | 'duplicate' | 'error' | null>(null)
  const [pending, setPending] = useState(false)

  if (status === 'loading') return null
  if (status === 'signedOut') {
    return (
      <Link href="/ingresar" className="btn btn-sm btn-ghost">
        {t('report')}
      </Link>
    )
  }
  if (result === 'sent' || result === 'duplicate') {
    return (
      <p role="status" className="text-sm text-muted">
        {t(result, { target: targetType })}
      </p>
    )
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true)
        }}
        className="btn btn-sm btn-ghost"
      >
        {t('report')}
      </button>
    )
  }

  async function submit(e: SyntheticEvent) {
    e.preventDefault()
    setPending(true)
    const text = details.trim()
    const { error } = await backend(locale)
      .from('reports')
      .insert({
        target_type: targetType,
        target_id: targetId,
        reason,
        ...(text ? { details: text } : {}),
      })
    setPending(false)
    // 23505: this user already reported this target.
    setResult(error ? (error.code === '23505' ? 'duplicate' : 'error') : 'sent')
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex w-full flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-semibold">{t('title', { target: targetType })}</legend>
        {REASONS.map((r) => (
          <label key={r} className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="radio"
              name="reason"
              value={r}
              checked={reason === r}
              onChange={() => {
                setReason(r)
              }}
              className="size-4 accent-indigo"
            />
            {t(`reasons.${r}`)}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {reason === 'other' ? t('detailsRequired') : t('details')}
        <textarea
          required={reason === 'other'}
          maxLength={500}
          rows={3}
          value={details}
          onChange={(e) => {
            setDetails(e.target.value)
          }}
          className="field-input min-h-20 font-normal"
        />
      </label>
      {result === 'error' && (
        <p role="alert" className="text-sm text-danger">
          {t('error')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending || (reason === 'other' && !details.trim())}
          className="btn btn-sm btn-danger"
        >
          {t('send')}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false)
          }}
          className="btn btn-sm btn-ghost"
        >
          {t('cancel')}
        </button>
      </div>
    </form>
  )
}
