'use client'

import dynamic from 'next/dynamic'
import { useLocale, useTranslations } from 'next-intl'
import { startTransition, useActionState, useState, type ReactNode } from 'react'

import { saveOpportunity } from './actions'
import type { OpportunityDetail } from './get-opportunity'
import { INCLUDES } from './schema'
import type { Schedule } from './sessions'

import { CAUSE_COLORS, CAUSES, isCause, type Cause } from '@/lib/causes'

function LocationPickerPlaceholder() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <div className="h-5 w-64 motion-safe:animate-pulse rounded bg-current/10" />
      <div className="h-80 w-full motion-safe:animate-pulse rounded border border-current/20 bg-current/10" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <div className="h-5 w-20 motion-safe:animate-pulse rounded bg-current/10" />
          <div className="h-[42px] w-full motion-safe:animate-pulse rounded border border-current/20 bg-current/10" />
        </div>
        <div className="flex flex-col gap-1">
          <div className="h-5 w-20 motion-safe:animate-pulse rounded bg-current/10" />
          <div className="h-[42px] w-full motion-safe:animate-pulse rounded border border-current/20 bg-current/10" />
        </div>
      </div>
    </div>
  )
}

// MapLibre touches window and WebGL: lazy-load only on the client when the opportunity is onsite.
const LocationPicker = dynamic(() => import('./location-picker').then((m) => m.LocationPicker), {
  ssr: false,
  loading: LocationPickerPlaceholder,
})

const field =
  'w-full rounded-xl border-2 border-foreground bg-card px-3.5 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-link'
const WEEK = [1, 2, 3, 4, 5, 6, 0] // Monday first, as in Colombia

export function OpportunityForm({
  opportunity,
  schedule,
}: {
  /** The opportunity to edit; omitted when creating. */
  opportunity?: OpportunityDetail
  /** Its schedule rebuilt from the future sessions, when there are any. */
  schedule?: Schedule | null
}) {
  const t = useTranslations('opportunityForm')
  const tc = useTranslations('causes')
  const ti = useTranslations('opportunity.include')
  const locale = useLocale()
  const [state, formAction, pending] = useActionState(saveOpportunity, { ok: false })
  const errors = state.errors ?? {}
  const o = opportunity
  const [remote, setRemote] = useState(o?.is_remote ?? false)
  const [type, setType] = useState<Schedule['type']>(
    schedule?.type ?? o?.schedule_type ?? 'recurring',
  )
  const [pin, setPin] = useState(
    typeof o?.lat === 'number' && typeof o.lng === 'number' ? { lat: o.lat, lng: o.lng } : null,
  )
  const [preview, setPreview] = useState<{ title: string; cause: Cause | undefined }>({
    title: o?.title ?? '',
    cause: o?.cause,
  })
  const includes = (o?.includes ?? {}) as Record<string, unknown>
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })

  const err = (name: string) =>
    errors[name] && (
      <p id={`opp-${name}-error`} className="text-sm text-danger">
        {t(`errors.${name}`)}
      </p>
    )
  const a11y = (name: string) => ({
    id: `opp-${name}`,
    name,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `opp-${name}-error` : undefined,
  })
  const row = (name: string, control: ReactNode, optional = false) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`opp-${name}`}>
        {t(`fields.${name}`)}
        {optional && <span className="text-sm opacity-75"> {t('optional')}</span>}
      </label>
      {control}
      {err(name)}
    </div>
  )
  const check = (name: string, label: string, checked: boolean, value = 'on') => (
    <label key={`${name}-${value}`} className="flex items-center gap-2">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        className="size-4"
      />
      {label}
    </label>
  )

  return (
    <div className="flex flex-wrap items-start gap-8">
      <form
        className="sticker flex min-w-0 flex-[1_1_560px] flex-col gap-4 px-6 pt-6 pb-7 md:px-7"
        onChange={(e) => {
          // Only title and cause feed the preview; everything else stays uncontrolled.
          const el = e.target as unknown as HTMLInputElement
          if (el.name === 'title') setPreview((p) => ({ ...p, title: el.value }))
          if (el.name === 'cause')
            setPreview((p) => ({ ...p, cause: isCause(el.value) ? el.value : undefined }))
        }}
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
        {o && <input type="hidden" name="id" value={o.id} />}
        {row(
          'title',
          <input
            {...a11y('title')}
            className={field}
            required
            minLength={5}
            maxLength={120}
            defaultValue={o?.title}
          />,
        )}
        {row(
          'description',
          <textarea
            {...a11y('description')}
            className={field}
            rows={6}
            required
            minLength={30}
            maxLength={4000}
            defaultValue={o?.description}
          />,
        )}
        {row(
          'cause',
          <select {...a11y('cause')} className={field} required defaultValue={o?.cause ?? ''}>
            <option value="" disabled>
              {t('choose')}
            </option>
            {CAUSES.map((c) => (
              <option key={c} value={c}>
                {tc(c)}
              </option>
            ))}
          </select>,
        )}

        <fieldset
          className="flex flex-col gap-3"
          aria-describedby={errors.lat ? 'opp-lat-error' : undefined}
        >
          <legend className="mb-3 w-full border-t-2 border-foreground pt-5 [font-family:var(--font-display)] text-[22px] font-bold">
            {t('where')}
          </legend>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="is_remote"
              checked={remote}
              onChange={(e) => {
                setRemote(e.target.checked)
              }}
              className="size-4"
            />
            {t('fields.is_remote')}
          </label>
          {!remote && (
            <>
              {row(
                'address',
                <input
                  {...a11y('address')}
                  className={field}
                  maxLength={200}
                  defaultValue={o?.address ?? ''}
                />,
                true,
              )}
              {row(
                'city',
                <input
                  {...a11y('city')}
                  className={field}
                  maxLength={80}
                  defaultValue={o?.city ?? ''}
                />,
                true,
              )}
              {row(
                'region',
                <input
                  {...a11y('region')}
                  className={field}
                  maxLength={80}
                  defaultValue={o?.region ?? ''}
                />,
                true,
              )}
              <LocationPicker value={pin} onChange={setPin} />
              {err('lat')}
              {err('lng')}
            </>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 w-full border-t-2 border-foreground pt-5 [font-family:var(--font-display)] text-[22px] font-bold">
            {t('when')}
          </legend>
          <div className="flex flex-wrap gap-4">
            {(['recurring', 'one_off'] as const).map((v) => (
              <label key={v} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="schedule_type"
                  value={v}
                  checked={type === v}
                  onChange={() => {
                    setType(v)
                  }}
                  className="size-4"
                />
                {t(`scheduleType.${v}`)}
              </label>
            ))}
          </div>
          {type === 'one_off' ? (
            row(
              'date',
              <input
                {...a11y('date')}
                type="date"
                className={field}
                required
                defaultValue={schedule?.type === 'one_off' ? schedule.date : ''}
              />,
            )
          ) : (
            <fieldset aria-describedby={errors.weekdays ? 'opp-weekdays-error' : undefined}>
              <legend className="mb-1">{t('fields.weekdays')}</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {WEEK.map((d) =>
                  check(
                    'weekdays',
                    weekday.format(new Date(Date.UTC(2024, 0, 7 + d))), // 2024-01-07 is a Sunday
                    schedule?.type === 'recurring' && schedule.weekdays.includes(d),
                    String(d),
                  ),
                )}
              </div>
              {err('weekdays')}
            </fieldset>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            {row(
              'start',
              <input
                {...a11y('start')}
                type="time"
                className={field}
                required
                defaultValue={schedule?.start ?? ''}
              />,
            )}
            {row(
              'end',
              <input
                {...a11y('end')}
                type="time"
                className={field}
                required
                defaultValue={schedule?.end ?? ''}
              />,
            )}
            {row(
              'spots',
              <input
                {...a11y('spots')}
                type="number"
                min={1}
                max={500}
                className={field}
                required
                defaultValue={schedule?.spots ?? ''}
              />,
            )}
          </div>
          {row(
            'duration_hours',
            <input
              {...a11y('duration_hours')}
              type="number"
              step="0.5"
              min={0.5}
              max={999.9}
              className={field}
              required
              defaultValue={o?.duration_hours ?? ''}
            />,
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 w-full border-t-2 border-foreground pt-5 [font-family:var(--font-display)] text-[22px] font-bold">
            {t('requirements')}
          </legend>
          {row(
            'min_age',
            <input
              {...a11y('min_age')}
              type="number"
              min={18}
              max={99}
              className={field}
              required
              defaultValue={o?.min_age ?? 18}
            />,
          )}
          {row(
            'skills',
            <input
              {...a11y('skills')}
              className={field}
              placeholder={t('skillsHint')}
              defaultValue={o?.skills.join(', ') ?? ''}
            />,
            true,
          )}
          {row(
            'languages',
            <input
              {...a11y('languages')}
              className={field}
              required
              placeholder="es, en"
              defaultValue={o?.languages.join(', ') ?? 'es'}
            />,
          )}
          <fieldset>
            <legend className="mb-1">{t('fields.includes')}</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {INCLUDES.map((k) => check('includes', ti(k), includes[k] === true, k))}
            </div>
          </fieldset>
          {row(
            'contact',
            <input
              {...a11y('contact')}
              className={field}
              maxLength={200}
              defaultValue={o?.contact ?? ''}
            />,
            true,
          )}
          {check('auto_approve', t('fields.auto_approve'), o?.auto_approve ?? false)}
        </fieldset>

        {errors.form && (
          <p role="alert" className="text-danger">
            {t(`errors.${errors.form}`)}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="btn btn-primary self-start disabled:opacity-60"
        >
          {pending ? t('saving') : t('save')}
        </button>
      </form>
      <aside aria-label={t('preview')} className="flex min-w-0 flex-[1_1_320px] flex-col gap-3">
        {/* Its own indigo pill: the aside sits on the band when beside the form, on paper when below. */}
        <span className="self-start rounded-full bg-indigo px-3 py-1 text-sm font-semibold text-white">
          {t('previewLabel')}
        </span>
        <div className="overflow-hidden rounded-[22px] border-2 border-foreground bg-card">
          <p
            className="px-[18px] py-2.5 text-[13px] font-semibold"
            style={{
              background: preview.cause
                ? `color-mix(in srgb, ${CAUSE_COLORS[preview.cause]} 15%, var(--card))`
                : 'var(--soft)',
            }}
          >
            {preview.cause ? tc(preview.cause) : t('choose')}
          </p>
          <p
            className={`px-[18px] pt-3.5 pb-[18px] [font-family:var(--font-display)] text-[22px] leading-[1.2] font-bold ${preview.title ? '' : 'text-muted'}`}
          >
            {preview.title || t('fields.title')}
          </p>
        </div>
      </aside>
    </div>
  )
}
