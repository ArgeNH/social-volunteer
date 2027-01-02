'use client'

import { useLocale, useTranslations } from 'next-intl'
import { type ChangeEvent, startTransition, useActionState, useState } from 'react'

import type { FormState } from './actions'

import { SocialIcon, type SocialPlatform } from '@/components/social-icons'
import { sameSite } from '@/features/claims/schema'
import { Link } from '@/i18n/navigation'
import type { Tables } from '@/lib/backend/types'

type Org = Tables<'organizations'>

interface FieldDef {
  name:
    | 'name'
    | 'legal_id'
    | 'website'
    | 'instagram'
    | 'facebook'
    | 'x'
    | 'description'
    | 'city'
    | 'region'
    | 'contact_role'
    | 'contact_phone'
  min?: number
  max?: number
  pattern?: string
  type?: 'url' | 'tel'
  multiline?: boolean
  autoComplete?: string
  social?: SocialPlatform
  hintKey?: 'legal_id' | 'description'
}

const IDENTITY_FIELDS: FieldDef[] = [
  { name: 'name', min: 3, max: 120, autoComplete: 'organization' },
  { name: 'legal_id', min: 5, max: 30, pattern: '[0-9A-Za-z.\\-]+', hintKey: 'legal_id' },
  { name: 'description', min: 30, max: 2000, multiline: true, hintKey: 'description' },
]

const LINK_FIELDS: FieldDef[] = [
  { name: 'website', type: 'url', social: 'website' },
  { name: 'instagram', type: 'url', social: 'instagram' },
  { name: 'facebook', type: 'url', social: 'facebook' },
  { name: 'x', type: 'url', social: 'x' },
]

const LOCATION_FIELDS: FieldDef[] = [
  { name: 'city', min: 2, max: 80 },
  { name: 'region', min: 2, max: 80 },
]

const CONTACT_FIELDS: FieldDef[] = [
  { name: 'contact_role', min: 2, max: 80, autoComplete: 'organization-title' },
  // No pattern: the server's message says what to write, the browser's does not.
  { name: 'contact_phone', min: 7, max: 25, type: 'tel', autoComplete: 'tel' },
]

function initialValue(org: Org | undefined, name: FieldDef['name']): string {
  if (!org) return ''
  if (name === 'instagram' || name === 'facebook' || name === 'x') {
    const s = org.socials
    const v = s && typeof s === 'object' && !Array.isArray(s) ? s[name] : undefined
    return typeof v === 'string' ? v : ''
  }
  return org[name] ?? ''
}

function StepHeader({ num, title, hint }: { num: number; title: string; hint?: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-sm font-extrabold text-background"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {num}
      </span>
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </div>
    </div>
  )
}

export function OrganizationForm({
  action,
  organization,
  accountEmail,
  listed = [],
  editing = false,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>
  /** A rejected organization to fix and resubmit, or the one being edited; omitted when registering. */
  organization?: Org
  /** Where the notices about the organization go. */
  accountEmail?: string | undefined
  /** Organizations nobody manages yet, suggested when they share the typed website. */
  listed?: Pick<Org, 'id' | 'name' | 'city' | 'website'>[]
  /** A verified organization edits its public data: what was verified is only shown. */
  editing?: boolean
}) {
  const t = useTranslations('organization')
  const locale = useLocale()
  const [state, formAction, pending] = useActionState(action, { ok: false })
  const errors = state.errors ?? {}
  const [website, setWebsite] = useState('')
  const matches = listed.filter((o) => sameSite(o.website, website.trim()))

  const renderField = (f: FieldDef) => {
    const error = errors[f.name]
    const required = f.min !== undefined
    const locked = editing && (f.name === 'name' || f.name === 'legal_id')
    const props = {
      id: `org-${f.name}`,
      name: f.name,
      className: `field-input ${locked ? 'bg-soft' : ''}`,
      readOnly: locked,
      defaultValue: initialValue(organization, f.name),
      required,
      ...(f.min !== undefined ? { minLength: f.min } : {}),
      ...(f.max !== undefined ? { maxLength: f.max } : {}),
      ...(f.autoComplete ? { autoComplete: f.autoComplete } : {}),
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error ? `org-${f.name}-error` : undefined,
    }
    return (
      <div key={f.name} className="flex flex-col gap-1.5">
        <label
          htmlFor={props.id}
          className="inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          {f.social && <SocialIcon platform={f.social} className="size-4 text-muted" />}
          <span>{t(`fields.${f.name}`)}</span>
          {!required && <span className="font-normal text-muted">{t('optional')}</span>}
        </label>
        {f.multiline ? (
          <textarea {...props} rows={5} className="field-input min-h-32" />
        ) : (
          <input
            {...props}
            type={f.type ?? 'text'}
            {...(f.pattern ? { pattern: f.pattern } : {})}
            {...(f.type === 'url' ? { placeholder: 'https://' } : {})}
            {...(f.name === 'website'
              ? {
                  onChange: (e: ChangeEvent<HTMLInputElement>) => {
                    setWebsite(e.target.value)
                  },
                }
              : {})}
          />
        )}
        {f.hintKey && !error && <p className="text-[13px] text-muted">{t(`hints.${f.hintKey}`)}</p>}
        {error && (
          <p id={`org-${f.name}-error`} className="text-sm text-danger">
            {t(`errors.${f.name}`)}
          </p>
        )}
      </div>
    )
  }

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
      {organization && <input type="hidden" name="org_id" value={organization.id} />}

      <section className="rounded-2xl bg-background p-5">
        <StepHeader
          num={1}
          title={t('steps.identity')}
          hint={t(editing ? 'steps.identityLocked' : 'steps.identityHint')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {IDENTITY_FIELDS.map((f) => (
            <div key={f.name} className={f.multiline ? 'sm:col-span-2' : ''}>
              {renderField(f)}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-background p-5">
        <StepHeader num={2} title={t('steps.links')} hint={t('steps.linksHint')} />
        <div className="grid gap-4 sm:grid-cols-2">{LINK_FIELDS.map(renderField)}</div>
        <div role="status">
          {matches.length > 0 && (
            <div className="mt-4 flex flex-col gap-2 rounded-xl bg-soft px-3 py-2 text-sm">
              <p className="font-semibold">{t('listed.title', { count: matches.length })}</p>
              <p>{t('listed.help')}</p>
              <ul className="flex flex-col gap-1">
                {matches.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={`/organizaciones/${o.id}/administrar`}
                      className="font-semibold text-link underline"
                    >
                      {t('listed.claim', { org: o.name })}
                    </Link>
                    {o.city && ` · ${o.city}`}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl bg-background p-5">
        <StepHeader num={3} title={t('steps.location')} />
        <div className="grid gap-4 sm:grid-cols-2">{LOCATION_FIELDS.map(renderField)}</div>
      </section>

      {!editing && (
        <section className="rounded-2xl bg-background p-5">
          <StepHeader num={4} title={t('steps.contact')} hint={t('steps.contactHint')} />
          <div className="grid gap-4 sm:grid-cols-2">{CONTACT_FIELDS.map(renderField)}</div>
        </section>
      )}

      {errors.form && (
        <p role="alert" className="text-danger">
          {t(`errors.${errors.form}`)}
        </p>
      )}
      {accountEmail && (
        <p className="text-sm text-muted">
          {t.rich('noticesTo', {
            email: accountEmail,
            mail: (chunks) => <strong className="break-words text-foreground">{chunks}</strong>,
          })}
        </p>
      )}
      {editing && state.ok && !pending && (
        <p
          role="status"
          className="rounded-xl border border-foreground/20 bg-soft px-4 py-3 text-sm font-semibold"
        >
          {t('saved')}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary self-start">
        {pending
          ? t(editing ? 'saving' : 'submitting')
          : t(editing ? 'save' : organization ? 'resubmit' : 'submit')}
      </button>
    </form>
  )
}
