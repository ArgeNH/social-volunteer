'use client'

import { useLocale, useTranslations } from 'next-intl'
import { startTransition, useActionState } from 'react'

import type { FormState } from './actions'

import type { Tables } from '@/lib/backend/types'

type Org = Tables<'organizations'>

const FIELDS = [
  { name: 'name', min: 3, max: 120, autoComplete: 'organization' },
  { name: 'legal_id', min: 5, max: 30, pattern: '[0-9A-Za-z.\\-]+' },
  { name: 'website', type: 'url' },
  { name: 'instagram', type: 'url' },
  { name: 'facebook', type: 'url' },
  { name: 'x', type: 'url' },
  { name: 'description', min: 30, max: 2000, multiline: true },
  { name: 'city', min: 2, max: 80 },
  { name: 'region', min: 2, max: 80 },
] as const

function initialValue(org: Org | undefined, name: (typeof FIELDS)[number]['name']): string {
  if (!org) return ''
  if (name === 'instagram' || name === 'facebook' || name === 'x') {
    const s = org.socials
    const v = s && typeof s === 'object' && !Array.isArray(s) ? s[name] : undefined
    return typeof v === 'string' ? v : ''
  }
  return org[name] ?? ''
}

export function OrganizationForm({
  action,
  organization,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>
  /** A rejected organization to fix and resubmit; omitted when registering. */
  organization?: Org
}) {
  const t = useTranslations('organization')
  const locale = useLocale()
  const [state, formAction, pending] = useActionState(action, { ok: false })
  const errors = state.errors ?? {}
  const field =
    'w-full rounded border border-current/40 bg-transparent px-3 py-2 focus-visible:outline-2 focus-visible:outline-flag'

  return (
    <form
      className="flex max-w-xl flex-col gap-4"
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
      {organization && <input type="hidden" name="org_id" value={organization.id} />}
      {FIELDS.map((f) => {
        const error = errors[f.name]
        const required = 'min' in f
        const props = {
          id: `org-${f.name}`,
          name: f.name,
          className: field,
          defaultValue: initialValue(organization, f.name),
          required,
          ...('min' in f ? { minLength: f.min, maxLength: f.max } : {}),
          ...('autoComplete' in f ? { autoComplete: f.autoComplete } : {}),
          'aria-invalid': error ? true : undefined,
          'aria-describedby': error ? `org-${f.name}-error` : undefined,
        }
        return (
          <div key={f.name} className="flex flex-col gap-1">
            <label htmlFor={props.id}>
              {t(`fields.${f.name}`)}
              {!required && <span className="text-sm opacity-75"> {t('optional')}</span>}
            </label>
            {'multiline' in f ? (
              <textarea {...props} rows={6} />
            ) : (
              <input
                {...props}
                type={'type' in f ? f.type : 'text'}
                {...('pattern' in f ? { pattern: f.pattern } : {})}
                {...('type' in f ? { placeholder: 'https://' } : {})}
              />
            )}
            {error && (
              <p id={`org-${f.name}-error`} className="text-sm text-flag">
                {t(`errors.${f.name}`)}
              </p>
            )}
          </div>
        )
      })}
      {errors.form && (
        <p role="alert" className="text-flag">
          {t(`errors.${errors.form}`)}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded bg-ink px-4 py-2 font-bold text-sun focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flag disabled:opacity-60 dark:bg-sun dark:text-ink"
      >
        {pending ? t('submitting') : t(organization ? 'resubmit' : 'submit')}
      </button>
    </form>
  )
}
