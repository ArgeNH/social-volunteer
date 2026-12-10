'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'

import { authErrorKey, type AuthErrorKey } from './errors'

import { ensureProfile } from '@/features/profile/ensure-profile'
import { Link } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'

const text = (v: FormDataEntryValue | null): string => (typeof v === 'string' ? v : '')

export function AuthForm({ mode }: { mode: 'signIn' | 'signUp' }) {
  const t = useTranslations('auth')
  const locale = useLocale() as 'es' | 'en'
  const [error, setError] = useState<AuthErrorKey | null>(null)
  const [pending, setPending] = useState(false)
  const [checkEmail, setCheckEmail] = useState(false)

  async function onSubmit(form: FormData) {
    setPending(true)
    setError(null)
    const email = text(form.get('email'))
    const password = text(form.get('password'))
    const name = text(form.get('name'))
    const client = backend(locale)
    const res =
      mode === 'signUp'
        ? await client.auth.signUp.email({
            email,
            password,
            name,
            callbackURL: `${window.location.origin}/${locale}/ingresar`,
          })
        : await client.auth.signIn.email({ email, password })
    const user = res.error ? null : res.data.user
    // With email verification on, a sign-up answers without a user until the link is opened.
    if (!user && !res.error && mode === 'signUp') {
      setCheckEmail(true)
      setPending(false)
      return
    }
    if (!user) {
      setError(authErrorKey(res.error ?? {}))
      setPending(false)
      return
    }
    try {
      await ensureProfile(
        client,
        { id: user.id, ...(user.name ? { name: user.name } : {}) },
        locale,
      )
    } catch {
      setError('unknown')
      setPending(false)
      return
    }
    // Full reload on purpose: every server and client component must see the new session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/${locale}`)
  }

  async function onGoogle() {
    setError(null)
    const { error: err } = await backend(locale).auth.signIn.social({
      provider: 'google',
      callbackURL: `/${locale}`,
    })
    if (err) setError(authErrorKey(err))
  }

  const field =
    'w-full rounded border border-current/40 bg-transparent px-3 py-2 focus-visible:outline-2 focus-visible:outline-flag'
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-4">
      <h1 className="text-3xl font-bold">{t(`${mode}.title`)}</h1>
      <form className="flex flex-col gap-3" action={onSubmit}>
        {mode === 'signUp' && (
          <label className="flex flex-col gap-1">
            <span>{t('name')}</span>
            <input className={field} name="name" autoComplete="name" required />
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span>{t('email')}</span>
          <input className={field} name="email" type="email" autoComplete="email" required />
        </label>
        <label className="flex flex-col gap-1">
          <span>{t('password')}</span>
          <input
            className={field}
            name="password"
            type="password"
            minLength={10}
            autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
            required
          />
          {mode === 'signUp' && <span className="text-sm opacity-75">{t('passwordHint')}</span>}
        </label>
        {mode === 'signUp' && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="privacy" required className="mt-1 size-4 accent-flag" />
            <span>
              {t.rich('privacyConsent', {
                link: (chunks) => (
                  <Link href="/privacidad" target="_blank" className="underline">
                    {chunks}
                  </Link>
                ),
              })}
            </span>
          </label>
        )}
        {checkEmail && <p role="status">{t('checkEmail')}</p>}
        {error && (
          <p role="alert" className="text-flag">
            {t(`errors.${error}`)}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-ink px-4 py-2 font-bold text-sun focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flag disabled:opacity-60 dark:bg-sun dark:text-ink"
        >
          {pending ? t('submitting') : t(`${mode}.submit`)}
        </button>
      </form>
      <button
        type="button"
        onClick={() => void onGoogle()}
        className="rounded border border-current px-4 py-2 focus-visible:outline-2 focus-visible:outline-flag"
      >
        {t('google')}
      </button>
      <p className="-mt-2 text-sm opacity-80">
        {t.rich('googleConsent', {
          link: (chunks) => (
            <Link href="/privacidad" target="_blank" className="underline">
              {chunks}
            </Link>
          ),
        })}
      </p>
      <p className="text-sm">
        {t(`${mode}.switchPrompt`)}{' '}
        <Link className="underline" href={mode === 'signIn' ? '/registro' : '/ingresar'}>
          {t(`${mode}.switchLink`)}
        </Link>
      </p>
    </div>
  )
}
