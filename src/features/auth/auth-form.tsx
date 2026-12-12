'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'

import { authErrorKey, type AuthErrorKey } from './errors'

import { ensureProfile } from '@/features/profile/ensure-profile'
import { Link } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'

const text = (v: FormDataEntryValue | null): string => (typeof v === 'string' ? v : '')

export function AuthForm({ mode, next = '' }: { mode: 'signIn' | 'signUp'; next?: string }) {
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
            callbackURL: `${window.location.origin}/${locale}/ingresar${next ? `?next=${encodeURIComponent(next)}` : ''}`,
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
    window.location.assign(`/${locale}${next}`)
  }

  async function onGoogle() {
    setError(null)
    const { error: err } = await backend(locale).auth.signIn.social({
      provider: 'google',
      callbackURL: `/${locale}${next}`,
    })
    if (err) setError(authErrorKey(err))
  }

  const field =
    'h-12 w-full rounded-xl border-2 border-foreground bg-transparent px-3.5 text-base focus-visible:outline-2 focus-visible:outline-link'
  return (
    // Sits on the indigo page: its own blue focus ring, since sun on white is invisible.
    <div className="flex w-full max-w-[480px] min-w-0 flex-[1_1_420px] flex-col gap-4 rounded-[28px] border-2 border-ink bg-card p-6 text-foreground shadow-[8px_8px_0_#ffd21f] md:p-8 [&_:focus-visible]:outline-link">
      <h2 className="text-[32px] font-extrabold">{t(`${mode}.title`)}</h2>
      <form className="flex flex-col gap-3" action={onSubmit}>
        {mode === 'signUp' && (
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            <span>{t('name')}</span>
            <input className={field} name="name" autoComplete="name" required />
          </label>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          <span>{t('email')}</span>
          <input className={field} name="email" type="email" autoComplete="email" required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          <span>{t('password')}</span>
          <input
            className={field}
            name="password"
            type="password"
            minLength={10}
            autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
            required
          />
          {mode === 'signUp' && <span className="font-normal text-muted">{t('passwordHint')}</span>}
        </label>
        {mode === 'signUp' && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="privacy" required className="mt-1 size-4 accent-indigo" />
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
          <p role="alert" className="text-danger">
            {t(`errors.${error}`)}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-sun disabled:opacity-60">
          {pending ? t('submitting') : t(`${mode}.submit`)}
        </button>
      </form>
      <button type="button" onClick={() => void onGoogle()} className="btn btn-secondary">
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
        <Link
          className="underline"
          href={{
            pathname: mode === 'signIn' ? '/registro' : '/ingresar',
            ...(next ? { query: { next } } : {}),
          }}
        >
          {t(`${mode}.switchLink`)}
        </Link>
      </p>
    </div>
  )
}
