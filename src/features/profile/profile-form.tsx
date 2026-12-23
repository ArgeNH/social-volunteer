'use client'

import { useLocale, useTranslations } from 'next-intl'
import { startTransition, useActionState, useEffect, useRef, useState } from 'react'

import type { ProfileFormState } from './actions'
import type { ProfilePreferences } from './schema'

import { CAUSES, CAUSE_COLORS, type Cause } from '@/lib/causes'

export function ProfileForm({
  action,
  initialProfile,
}: {
  action: (prev: ProfileFormState, form: FormData) => Promise<ProfileFormState>
  initialProfile: ProfilePreferences
}) {
  const t = useTranslations('profile')
  const tc = useTranslations('causes')
  const uiLocale = useLocale()
  const [homeCity, setHomeCity] = useState(initialProfile.home_city ?? '')
  const [state, formAction, pending] = useActionState(
    async (prev: ProfileFormState, form: FormData) => {
      const next = await action(prev, form)
      // The saved name can differ from the typed one: "bogota" is kept as "Bogotá, D.C.".
      // Unless it was edited again while saving.
      if (next.saved)
        setHomeCity((now) =>
          now === form.get('home_city') ? (next.profile?.home_city ?? '') : now,
        )
      return next
    },
    { ok: false, profile: initialProfile },
  )
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [state])
  const errors = state.errors ?? {}
  const activeProfile = state.profile ?? initialProfile

  const [displayName, setDisplayName] = useState(initialProfile.display_name ?? '')
  const [preferredLocale, setPreferredLocale] = useState<'es' | 'en'>(initialProfile.locale)
  const [cityCleared, setCityCleared] = useState(false)
  const [favoriteCauses, setFavoriteCauses] = useState<Cause[]>(initialProfile.favorite_causes)
  const [digestOptIn, setDigestOptIn] = useState(initialProfile.digest_opt_in)

  function toggleCause(cause: Cause) {
    setFavoriteCauses((prev) =>
      prev.includes(cause) ? prev.filter((item) => item !== cause) : [...prev, cause],
    )
  }

  function clearCity() {
    setHomeCity('')
    setCityCleared(true)
  }

  const savedCoords =
    !cityCleared &&
    activeProfile.home_city &&
    activeProfile.home_lat !== null &&
    activeProfile.home_lng !== null &&
    homeCity.trim().toLowerCase() === activeProfile.home_city.trim().toLowerCase()
      ? {
          city: activeProfile.home_city,
          lat: activeProfile.home_lat.toFixed(4),
          lng: activeProfile.home_lng.toFixed(4),
        }
      : null

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        setCityCleared(false)
        startTransition(() => {
          formAction(data)
        })
      }}
    >
      <input type="hidden" name="ui_locale" value={uiLocale} />

      <section className="rounded-2xl border border-foreground/15 bg-background/60 p-5">
        <h2 className="mb-4 text-xl font-bold">{t('sections.account')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-display-name" className="text-sm font-semibold">
              {t('fields.display_name')}
            </label>
            <input
              id="profile-display-name"
              name="display_name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
              className="field-input"
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value)
              }}
              aria-invalid={errors.display_name ? true : undefined}
              aria-describedby={
                errors.display_name ? 'profile-display-name-error' : 'profile-display-name-hint'
              }
            />
            {errors.display_name ? (
              <p id="profile-display-name-error" className="text-sm text-danger">
                {t(`errors.${errors.display_name}`)}
              </p>
            ) : (
              <p id="profile-display-name-hint" className="text-sm text-muted">
                {t('hints.display_name')}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-locale" className="text-sm font-semibold">
              {t('fields.locale')}
            </label>
            <select
              id="profile-locale"
              name="locale"
              className="field-input"
              value={preferredLocale}
              onChange={(e) => {
                setPreferredLocale(e.target.value === 'en' ? 'en' : 'es')
              }}
              aria-invalid={errors.locale ? true : undefined}
              aria-describedby={errors.locale ? 'profile-locale-error' : undefined}
            >
              <option value="es">{t('locales.es')}</option>
              <option value="en">{t('locales.en')}</option>
            </select>
            {errors.locale && (
              <p id="profile-locale-error" className="text-sm text-danger">
                {t(`errors.${errors.locale}`)}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-foreground/15 bg-background/60 p-5">
        <h2 className="mb-1 text-xl font-bold">{t('sections.location')}</h2>
        <p className="mb-4 text-sm text-muted">{t('hints.home_city')}</p>
        <div className="flex flex-col gap-2">
          <label htmlFor="profile-home-city" className="text-sm font-semibold">
            {t('fields.home_city')}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <input
              id="profile-home-city"
              name="home_city"
              type="text"
              maxLength={80}
              autoComplete="address-level2"
              placeholder={t('hints.home_cityPlaceholder')}
              className="field-input min-w-[180px] flex-1"
              value={homeCity}
              onChange={(e) => {
                setHomeCity(e.target.value)
                setCityCleared(false)
              }}
              aria-invalid={errors.home_city ? true : undefined}
              aria-describedby={errors.home_city ? 'profile-home-city-error' : undefined}
            />
            {(homeCity.trim() !== '' || savedCoords !== null) && (
              <button
                type="button"
                onClick={clearCity}
                className="btn btn-sm btn-secondary shrink-0"
              >
                {t('clearCity')}
              </button>
            )}
          </div>
          {savedCoords && !errors.home_city && (
            <p className="text-sm text-muted">{t('hints.home_citySaved', savedCoords)}</p>
          )}
          {/* Taken away while saving, so the same error is announced again. */}
          {errors.home_city && !pending && (
            <p id="profile-home-city-error" role="alert" className="text-sm text-danger">
              {t(`errors.${errors.home_city}`)}
            </p>
          )}
        </div>
      </section>

      <fieldset className="rounded-2xl border border-foreground/15 bg-background/60 p-5">
        <legend className="px-1 text-xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
          {t('sections.causes')}
        </legend>
        <p className="mb-4 text-sm text-muted">{t('hints.causes')}</p>
        <div className="flex flex-wrap gap-2.5">
          {CAUSES.map((cause) => {
            const checked = favoriteCauses.includes(cause)
            return (
              <label
                key={cause}
                className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border-2 px-4 py-1.5 text-sm font-semibold transition-colors ${
                  checked
                    ? 'border-foreground bg-soft text-foreground'
                    : 'border-foreground/20 bg-card text-foreground hover:border-foreground/60'
                }`}
              >
                <input
                  type="checkbox"
                  name="favorite_causes"
                  value={cause}
                  checked={checked}
                  onChange={() => {
                    toggleCause(cause)
                  }}
                  className="size-4 accent-indigo"
                />
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: CAUSE_COLORS[cause] }}
                />
                <span>{tc(cause)}</span>
              </label>
            )
          })}
        </div>
        {errors.favorite_causes && (
          <p className="mt-2 text-sm text-danger">{t(`errors.${errors.favorite_causes}`)}</p>
        )}
      </fieldset>

      <section className="rounded-2xl border border-foreground/15 bg-background/60 p-5">
        <h2 className="mb-3 text-xl font-bold">{t('sections.digest')}</h2>
        <div className="flex items-start gap-3">
          <input
            id="profile-digest-opt-in"
            type="checkbox"
            name="digest_opt_in"
            checked={digestOptIn}
            onChange={(e) => {
              setDigestOptIn(e.target.checked)
            }}
            aria-describedby="profile-digest-hint"
            className="mt-1 size-5 shrink-0 accent-indigo"
          />
          <div className="flex flex-col gap-1">
            <label
              htmlFor="profile-digest-opt-in"
              className="cursor-pointer text-base font-semibold"
            >
              {t('fields.digest_opt_in')}
            </label>
            <p id="profile-digest-hint" className="text-sm text-muted">
              {t('hints.digest')}
            </p>
          </div>
        </div>
      </section>

      {errors.form && (
        <p role="alert" className="text-sm font-medium text-danger">
          {t(`errors.${errors.form}`)}
        </p>
      )}

      {state.saved && !errors.form && (
        <p
          role="status"
          className="rounded-xl border border-foreground/20 bg-soft px-4 py-3 text-sm font-semibold text-foreground"
        >
          {t('saved')}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary self-start">
        {pending ? t('submitting') : t('submit')}
      </button>
    </form>
  )
}
