'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'

import { authErrorKey, type AuthErrorKey } from './errors'

import { ensureProfile } from '@/features/profile/ensure-profile'
import { Link } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'

export const text = (v: FormDataEntryValue | null): string => (typeof v === 'string' ? v : '')

export const field =
  'h-12 w-full rounded-xl border-2 border-foreground bg-transparent px-3.5 text-base focus-visible:outline-2 focus-visible:outline-link'
// Sits on the indigo page: its own blue focus ring, since sun on white is invisible.
export const card =
  'flex w-full max-w-[480px] min-w-0 flex-[1_1_420px] flex-col gap-4 rounded-[28px] border-2 border-ink bg-card p-6 text-foreground shadow-[8px_8px_0_#ffd21f] md:p-8 [&_:focus-visible]:outline-link'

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
    // Where the link of a confirmation email comes back to.
    const callbackURL = `${window.location.origin}/${locale}/ingresar${next ? `?next=${encodeURIComponent(next)}` : ''}`
    const res =
      mode === 'signUp'
        ? await client.auth.signUp.email({
            email,
            password,
            name,
            callbackURL,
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
      let failure = authErrorKey(res.error ?? {})
      if (failure === 'emailNotVerified') {
        const { error: resend } = await client.auth.resendVerificationEmail({ email, callbackURL })
        // 429: too many requests in a minute, and the link already sent still works.
        if (resend && resend.status !== 429) failure = authErrorKey(resend)
      }
      setError(failure)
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

  return (
    <div className={card}>
      <h2 className="text-[32px] font-extrabold">{t(`${mode}.title`)}</h2>
      <button
        type="button"
        onClick={() => void onGoogle()}
        className="btn w-full border-2 border-ink bg-white text-[#1f1f1f] hover:bg-[#f3f4f8]"
      >
        <svg className="size-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        <span>{t('google')}</span>
      </button>
      <p className="-mt-2 text-xs text-muted">
        {t.rich('googleConsent', {
          link: (chunks) => (
            <Link href="/privacidad" target="_blank" className="underline">
              {chunks}
            </Link>
          ),
        })}
      </p>
      <div className="flex items-center gap-3 text-sm text-muted">
        <span aria-hidden className="h-px flex-1 bg-foreground/15" />
        <span>{t('orEmail')}</span>
        <span aria-hidden className="h-px flex-1 bg-foreground/15" />
      </div>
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
        {mode === 'signIn' && (
          <Link href="/restablecer" className="self-start text-sm underline">
            {t('forgot')}
          </Link>
        )}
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
