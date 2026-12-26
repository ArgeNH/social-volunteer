'use client'

import { useLocale, useTranslations } from 'next-intl'
import { startTransition, useActionState, useState } from 'react'

import { requestClaim } from './actions'

const FIELDS = [
  { name: 'role_title', type: 'text', min: 2, max: 80, autoComplete: 'organization-title' },
  { name: 'legal_id', type: 'text', min: 5, max: 30, pattern: '[0-9A-Za-z.\\-]+' },
  { name: 'email', type: 'email', min: 5, max: 254, autoComplete: 'email' },
] as const

/** Someone who already manages an organization can only ask for the removal of another. */
export function ClaimForm({
  organizationId,
  canManage,
}: {
  organizationId: string
  canManage: boolean
}) {
  const t = useTranslations('claims')
  const locale = useLocale()
  const [state, formAction, pending] = useActionState(requestClaim, { ok: false })
  const [kind, setKind] = useState<'manage' | 'remove'>(canManage ? 'manage' : 'remove')
  const errors = state.errors ?? {}
  const a11y = (name: string, hint: boolean) => ({
    id: `claim-${name}`,
    name,
    className: 'field-input',
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name]
      ? `claim-${name}-error`
      : hint
        ? `claim-${name}-hint`
        : undefined,
  })
  const error = (name: string) =>
    errors[name] && (
      <p id={`claim-${name}-error`} className="text-sm text-danger">
        {t(`errors.${name}`)}
      </p>
    )

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        // Submitting through a transition keeps the typed values when the server answers with errors.
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        startTransition(() => {
          formAction(data)
        })
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="org_id" value={organizationId} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">{t('kindLegend')}</legend>
        {(canManage ? (['manage', 'remove'] as const) : (['remove'] as const)).map((k) => (
          <label key={k} className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="radio"
              name="kind"
              value={k}
              checked={kind === k}
              onChange={() => {
                setKind(k)
              }}
              className="size-4 accent-violet"
            />
            {t(`kinds.${k}`)}
          </label>
        ))}
        {kind === 'remove' && <p className="text-sm text-muted">{t('removeHelp')}</p>}
      </fieldset>
      {FIELDS.filter((f) => kind === 'manage' || f.name !== 'legal_id').map(
        ({ name, min, max, ...rest }) => (
          <div key={name} className="flex flex-col gap-1.5">
            <label htmlFor={`claim-${name}`} className="text-sm font-semibold">
              {t(`fields.${name}`)}
            </label>
            <input {...a11y(name, true)} {...rest} required minLength={min} maxLength={max} />
            {errors[name] ? (
              error(name)
            ) : (
              <p id={`claim-${name}-hint`} className="text-[13px] text-muted">
                {t(`hints.${name}`)}
              </p>
            )}
          </div>
        ),
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="claim-message" className="text-sm font-semibold">
          {t('fields.message')} <span className="font-normal text-muted">{t('optional')}</span>
        </label>
        <textarea {...a11y('message', false)} rows={4} maxLength={1000} />
        {error('message')}
      </div>
      {errors.form && (
        <p role="alert" className="text-danger">
          {t(`errors.${errors.form}`)}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary self-start">
        {pending ? t('submitting') : t('submit')}
      </button>
    </form>
  )
}
