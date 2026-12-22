'use client'

import dynamic from 'next/dynamic'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { startTransition, useActionState, useState, type ReactNode } from 'react'

import { saveOpportunity } from './actions'
import type { OpportunityDetail } from './get-opportunity'
import type { ImportedOpportunity } from './import'
import { INCLUDES } from './schema'
import type { Schedule } from './sessions'

import { CAUSE_COLORS, CAUSES, isCause, type Cause } from '@/lib/causes'

function LocationPickerPlaceholder() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <div className="h-5 w-64 rounded bg-soft motion-safe:animate-pulse" />
      <div className="h-80 w-full rounded-xl border border-foreground/15 bg-soft motion-safe:animate-pulse" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <div className="h-5 w-20 rounded bg-soft motion-safe:animate-pulse" />
          <div className="h-12 w-full rounded-xl border border-foreground/15 bg-soft motion-safe:animate-pulse" />
        </div>
        <div className="flex flex-col gap-1">
          <div className="h-5 w-20 rounded bg-soft motion-safe:animate-pulse" />
          <div className="h-12 w-full rounded-xl border border-foreground/15 bg-soft motion-safe:animate-pulse" />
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

const WEEK = [1, 2, 3, 4, 5, 6, 0] // Monday first, as in Colombia

const SKILL_SUGGESTIONS_ES = ['Trabajo en equipo', 'Primeros auxilios', 'Jardinería', 'Fotografía']
const SKILL_SUGGESTIONS_EN = ['Teamwork', 'First aid', 'Gardening', 'Photography']
const LANG_SUGGESTIONS = ['es', 'en', 'pt', 'fr']

function StepHeader({ num, title, hint }: { num: number; title: string; hint?: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-sun text-sm font-extrabold text-ink"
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

function ChipField({
  id,
  name,
  values,
  onChange,
  suggestions,
  placeholder,
  suggestionsLabel,
  removeLabel,
  maxItems = 10,
}: {
  id: string
  name: string
  values: string[]
  onChange: (next: string[]) => void
  suggestions: string[]
  placeholder: string
  suggestionsLabel: string
  removeLabel: (v: string) => string
  maxItems?: number
}) {
  const [draft, setDraft] = useState('')

  const add = (raw: string) => {
    const clean = raw.trim()
    if (!clean || values.length >= maxItems) return
    if (values.some((v) => v.toLowerCase() === clean.toLowerCase())) return
    onChange([...values, clean])
  }

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={values.join(', ')} />
      {values.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {values.map((v) => (
            <span
              key={v}
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-foreground bg-soft px-3 py-1 text-xs font-semibold"
            >
              <span>{v}</span>
              <button
                type="button"
                aria-label={removeLabel(v)}
                onClick={() => {
                  onChange(values.filter((item) => item !== v))
                }}
                className="font-bold hover:text-danger"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        id={id}
        type="text"
        value={draft}
        placeholder={placeholder}
        className="field-input"
        onChange={(e) => {
          setDraft(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault()
            add(draft)
            setDraft('')
          }
        }}
        onBlur={() => {
          if (draft.trim()) {
            add(draft)
            setDraft('')
          }
        }}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted">{suggestionsLabel}</span>
        {suggestions
          .filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()))
          .map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                add(s)
              }}
              className="rounded-full border border-dashed border-muted px-2.5 py-0.5 text-xs font-semibold text-muted hover:border-solid hover:border-foreground hover:text-foreground"
            >
              + {s}
            </button>
          ))}
      </div>
    </div>
  )
}

export function OpportunityForm({
  opportunity,
  schedule,
  imported,
}: {
  /** The opportunity to edit; omitted when creating. */
  opportunity?: OpportunityDetail
  /** Its schedule rebuilt from the future sessions, when there are any. */
  schedule?: Schedule | null
  /** Values read from a pasted call, when creating; `review` names the fields it did not find. */
  imported?: ImportedOpportunity | undefined
}) {
  const t = useTranslations('opportunityForm')
  const tc = useTranslations('causes')
  const ts = useTranslations('search')
  const to = useTranslations('opportunity')
  const ti = useTranslations('opportunity.include')
  const locale = useLocale()
  const [state, formAction, pending] = useActionState(saveOpportunity, { ok: false })
  const errors = state.errors ?? {}
  // The question about the affected dates is only valid for the values it was asked about.
  const [edited, setEdited] = useState<typeof state | null>(null)
  const affected = edited === state ? undefined : state.affectedDates
  const format = useFormatter()
  const range = (s: { startsAt: string; endsAt: string }) =>
    format.dateTimeRange(new Date(s.startsAt), new Date(s.endsAt), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'America/Bogota',
    })
  const o = opportunity
  // The spots of a transcribed date are a guess: the organization has to write its own.
  const spots =
    o?.source_url && o.sessions.some((s) => !s.spots_confirmed) ? undefined : schedule?.spots
  const im = imported?.values
  const review = new Set(imported?.review)
  const reviewTag = (name: string) =>
    review.has(name) && (
      <span className="ml-2 rounded-full bg-sun px-2 py-0.5 text-xs font-semibold text-ink">
        {t('import.review')}
      </span>
    )
  const [remote, setRemote] = useState(o?.is_remote ?? false)
  const [type, setType] = useState<Schedule['type']>(
    schedule?.type ?? o?.schedule_type ?? im?.schedule_type ?? 'recurring',
  )
  const [pin, setPin] = useState(
    typeof o?.lat === 'number' && typeof o.lng === 'number' ? { lat: o.lat, lng: o.lng } : null,
  )
  const [skills, setSkills] = useState<string[]>(o?.skills ?? im?.skills ?? [])
  const [languages, setLanguages] = useState<string[]>(
    o?.languages.length ? o.languages : im?.languages.length ? im.languages : ['es'],
  )
  const [preview, setPreview] = useState<{
    title: string
    cause: Cause | undefined
    city: string
    spots: string
  }>({
    title: o?.title ?? im?.title ?? '',
    cause: o?.cause ?? im?.cause,
    city: o?.city ?? im?.city ?? '',
    spots: spots ? String(spots) : '',
  })
  const includes = (o?.includes ?? im?.includes ?? {}) as Record<string, unknown>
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
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`opp-${name}`} className="text-sm font-semibold">
        {t(`fields.${name}`)}
        {optional && <span className="font-normal text-muted"> {t('optional')}</span>}
        {reviewTag(name)}
      </label>
      {control}
      {err(name)}
    </div>
  )
  const check = (name: string, label: string, checked: boolean, value = 'on') => (
    <label key={`${name}-${value}`} className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        className="size-4 accent-indigo"
      />
      {label}
    </label>
  )

  return (
    <div className="flex flex-wrap items-start gap-8">
      <form
        className="sticker flex min-w-0 flex-[1_1_560px] flex-col gap-5 px-6 pt-6 pb-7 md:px-7"
        onChange={(e) => {
          setEdited(state)
          const el = e.target as unknown as HTMLInputElement
          if (el.name === 'title') setPreview((p) => ({ ...p, title: el.value }))
          if (el.name === 'cause')
            setPreview((p) => ({ ...p, cause: isCause(el.value) ? el.value : undefined }))
          if (el.name === 'city') setPreview((p) => ({ ...p, city: el.value }))
          if (el.name === 'spots') setPreview((p) => ({ ...p, spots: el.value }))
        }}
        onSubmit={(e) => {
          // Submitting through a transition keeps the typed values when the server answers with errors.
          e.preventDefault()
          // The submitter tells which answer about the affected dates was clicked.
          const { submitter } = e.nativeEvent
          const data = new FormData(e.currentTarget, submitter)
          startTransition(() => {
            formAction(data)
          })
        }}
      >
        <input type="hidden" name="locale" value={locale} />
        {o && <input type="hidden" name="id" value={o.id} />}

        {/* Step 1: Basics */}
        <section className="rounded-2xl border border-foreground/15 bg-background/60 p-5">
          <StepHeader num={1} title={t('steps.basics')} hint={t('steps.basicsHint')} />
          <div className="flex flex-col gap-4">
            {row(
              'title',
              <input
                {...a11y('title')}
                className="field-input"
                required
                minLength={5}
                maxLength={120}
                defaultValue={o?.title ?? im?.title}
              />,
            )}
            {row(
              'cause',
              <select
                {...a11y('cause')}
                className="field-input"
                required
                defaultValue={o?.cause ?? im?.cause ?? ''}
              >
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
            {row(
              'description',
              <textarea
                {...a11y('description')}
                className="field-input min-h-32"
                rows={5}
                required
                minLength={30}
                maxLength={4000}
                defaultValue={o?.description ?? im?.description}
              />,
            )}
          </div>
        </section>

        {/* Step 2: Schedule & spots */}
        <section className="rounded-2xl border border-foreground/15 bg-background/60 p-5">
          <StepHeader num={2} title={t('steps.schedule')} hint={t('steps.scheduleHint')} />
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-4">
              {(['recurring', 'one_off'] as const).map((v) => (
                <label
                  key={v}
                  className="flex cursor-pointer items-center gap-2 text-sm font-medium"
                >
                  <input
                    type="radio"
                    name="schedule_type"
                    value={v}
                    checked={type === v}
                    onChange={() => {
                      setType(v)
                    }}
                    className="size-4 accent-indigo"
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
                  className="field-input"
                  required
                  defaultValue={schedule?.type === 'one_off' ? schedule.date : (im?.date ?? '')}
                />,
              )
            ) : (
              <fieldset aria-describedby={errors.weekdays ? 'opp-weekdays-error' : undefined}>
                <legend className="mb-2 text-sm font-semibold">
                  {t('fields.weekdays')}
                  {reviewTag('weekdays')}
                </legend>
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  {WEEK.map((d) =>
                    check(
                      'weekdays',
                      weekday.format(new Date(Date.UTC(2024, 0, 7 + d))), // 2024-01-07 is a Sunday
                      schedule?.type === 'recurring'
                        ? schedule.weekdays.includes(d)
                        : (im?.weekdays?.includes(d) ?? false),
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
                  className="field-input"
                  required
                  defaultValue={schedule?.start ?? im?.start ?? ''}
                />,
              )}
              {row(
                'end',
                <input
                  {...a11y('end')}
                  type="time"
                  className="field-input"
                  required
                  defaultValue={schedule?.end ?? im?.end ?? ''}
                />,
              )}
              {row(
                'spots',
                <input
                  {...a11y('spots')}
                  type="number"
                  min={1}
                  max={500}
                  className="field-input"
                  required
                  defaultValue={spots ?? ''}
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
                className="field-input"
                required
                defaultValue={o?.duration_hours ?? ''}
              />,
            )}
          </div>
        </section>

        {/* Step 3: Location */}
        <fieldset
          className="rounded-2xl border border-foreground/15 bg-background/60 p-5"
          aria-describedby={errors.lat ? 'opp-lat-error' : undefined}
        >
          <StepHeader num={3} title={t('steps.location')} />
          <div className="flex flex-col gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                name="is_remote"
                checked={remote}
                onChange={(e) => {
                  setRemote(e.target.checked)
                }}
                className="size-4 accent-indigo"
              />
              {t('fields.is_remote')}
            </label>
            {!remote && (
              <>
                {row(
                  'address',
                  <input
                    {...a11y('address')}
                    className="field-input"
                    maxLength={200}
                    defaultValue={o?.address ?? im?.address ?? ''}
                  />,
                  true,
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  {row(
                    'city',
                    <input
                      {...a11y('city')}
                      className="field-input"
                      maxLength={80}
                      defaultValue={o?.city ?? im?.city ?? ''}
                    />,
                    true,
                  )}
                  {row(
                    'region',
                    <input
                      {...a11y('region')}
                      className="field-input"
                      maxLength={80}
                      defaultValue={o?.region ?? ''}
                    />,
                    true,
                  )}
                </div>
                <LocationPicker value={pin} onChange={setPin} />
                {err('lat')}
                {err('lng')}
              </>
            )}
          </div>
        </fieldset>

        {/* Step 4: Requirements & includes */}
        <section className="rounded-2xl border border-foreground/15 bg-background/60 p-5">
          <StepHeader num={4} title={t('steps.requirements')} />
          <div className="flex flex-col gap-4">
            {row(
              'min_age',
              <input
                {...a11y('min_age')}
                type="number"
                min={18}
                max={99}
                className="field-input"
                required
                defaultValue={o ? (o.min_age ?? '') : (im?.min_age ?? 18)}
              />,
            )}
            {row(
              'skills',
              <ChipField
                id="opp-skills"
                name="skills"
                values={skills}
                onChange={setSkills}
                suggestions={locale === 'es' ? SKILL_SUGGESTIONS_ES : SKILL_SUGGESTIONS_EN}
                placeholder={t('chipPlaceholder')}
                suggestionsLabel={t('chipSuggestions')}
                removeLabel={(v) => t('removeChip', { value: v })}
              />,
              true,
            )}
            {row(
              'languages',
              <ChipField
                id="opp-languages"
                name="languages"
                values={languages}
                onChange={setLanguages}
                suggestions={LANG_SUGGESTIONS}
                placeholder="es, en"
                suggestionsLabel={t('chipSuggestions')}
                removeLabel={(v) => t('removeChip', { value: v })}
              />,
            )}
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">
                {t('fields.includes')}
                {reviewTag('includes')}
              </legend>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {INCLUDES.map((k) => check('includes', ti(k), includes[k] === true, k))}
              </div>
            </fieldset>
            {row(
              'contact',
              <input
                {...a11y('contact')}
                className="field-input"
                maxLength={200}
                defaultValue={o?.contact ?? im?.contact ?? ''}
              />,
              true,
            )}
            {check('auto_approve', t('fields.auto_approve'), o?.auto_approve ?? false)}
          </div>
        </section>

        {errors.form && (
          <p role="alert" className="text-danger">
            {t(`errors.${errors.form}`)}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary self-start">
          {pending ? t('saving') : t('save')}
        </button>
        {/* After «Guardar», so Enter never answers this question. */}
        {affected && (
          <div role="alert" className="flex flex-col items-start gap-3 rounded-xl bg-soft p-5">
            <p className="font-semibold">{t('change.title')}</p>
            <ul className="list-disc pl-5 text-sm">
              {affected.map((d) => (
                <li key={d.startsAt}>
                  {t('change.row', { from: range(d), to: range(d.to) })} ·{' '}
                  <strong>{t('change.people', { n: d.people })}</strong>
                </li>
              ))}
            </ul>
            <p className="text-sm">{t('change.hint')}</p>
            <div className="flex flex-wrap gap-2">
              {(['move', 'cancel'] as const).map((v) => (
                <button
                  key={v}
                  type="submit"
                  name="affected"
                  value={v}
                  disabled={pending}
                  className="btn btn-sm btn-secondary"
                >
                  {t(`change.${v}`)}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Upgraded live ResultCard preview */}
      <aside
        aria-label={t('preview')}
        className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 lg:sticky lg:top-6"
      >
        <span className="self-start rounded-full bg-indigo px-3 py-1 text-sm font-semibold text-white">
          {t('previewLabel')}
        </span>
        <div className="overflow-hidden rounded-[22px] border-2 border-foreground bg-card shadow-[5px_5px_0_var(--foreground)]">
          <div
            className="flex items-center justify-between gap-2 border-b border-foreground/15 px-[18px] py-2.5 text-[13px] font-semibold"
            style={{
              background: preview.cause
                ? `color-mix(in srgb, ${CAUSE_COLORS[preview.cause]} 18%, var(--card))`
                : 'var(--soft)',
            }}
          >
            <span className="inline-flex items-center gap-2">
              {preview.cause && (
                <span
                  aria-hidden
                  className="size-2.5 rounded-full"
                  style={{ background: CAUSE_COLORS[preview.cause] }}
                />
              )}
              {preview.cause ? tc(preview.cause) : t('choose')}
            </span>
            <span className="text-muted">{remote ? ts('remote') : preview.city || 'Bogotá'}</span>
          </div>
          <div className="flex flex-col gap-2.5 p-[18px]">
            {preview.spots && Number(preview.spots) > 0 && (
              <span className="self-start rounded-full bg-soft px-2.5 py-0.5 text-xs font-semibold">
                {to('spots', { n: Number(preview.spots) })}
              </span>
            )}
            <p
              className={`[font-family:var(--font-display)] text-[22px] leading-[1.2] font-bold ${preview.title ? '' : 'text-muted'}`}
            >
              {preview.title || t('fields.title')}
            </p>
            <p className="text-sm text-muted">
              {t(`scheduleType.${type}`)}
              {skills.length > 0 && ` · ${skills.slice(0, 2).join(', ')}`}
            </p>
          </div>
        </div>
      </aside>
    </div>
  )
}
