'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'

import { card, field, text } from './auth-form'
import { authErrorKey, type AuthErrorKey } from './errors'
import { signInHref, withNext } from './next-path'

import { Link } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'

/** Without a token asks for the emailed link; with one, for the new password. */
export function ResetPasswordForm({ token, next }: { token: string; next: string }) {
  const t = useTranslations('auth')
  const locale = useLocale() as 'es' | 'en'
  const [error, setError] = useState<AuthErrorKey | null>(null)
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)

  async function onSubmit(form: FormData) {
    setPending(true)
    setError(null)
    const { error: err } = token
      ? await backend(locale).auth.resetPassword({ token, newPassword: text(form.get('password')) })
      : await backend(locale).auth.requestPasswordReset({
          email: text(form.get('email')),
          redirectTo: `${window.location.origin}/${locale}/restablecer${next ? `?next=${encodeURIComponent(next)}` : ''}`,
        })
    setPending(false)
    // The rate limit may count only addresses with an account: showing it would reveal them.
    if (err && (token || err.status !== 429)) setError(authErrorKey(err))
    else setDone(true)
  }

  return (
    <div className={card}>
      <h2 className="text-[32px] font-extrabold">{t(token ? 'reset.newTitle' : 'reset.title')}</h2>
      {done ? (
        <p role="status">{t(token ? 'reset.done' : 'reset.sent')}</p>
      ) : (
        <form className="flex flex-col gap-3" action={onSubmit}>
          {token ? (
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              <span>{t('reset.newPassword')}</span>
              <input
                className={field}
                name="password"
                type="password"
                minLength={10}
                autoComplete="new-password"
                required
              />
              <span className="font-normal text-muted">{t('passwordHint')}</span>
            </label>
          ) : (
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              <span>{t('email')}</span>
              <input className={field} name="email" type="email" autoComplete="email" required />
            </label>
          )}
          {error && (
            <p role="alert" className="text-danger">
              {t(`errors.${error}`)}
            </p>
          )}
          {error === 'invalidLink' ? (
            <Link href={withNext('/restablecer', next)} className="btn btn-primary">
              {t('reset.another')}
            </Link>
          ) : (
            <button
              type="submit"
              disabled={pending}
              className="btn btn-primary disabled:opacity-60"
            >
              {pending ? t('submitting') : t(token ? 'reset.newSubmit' : 'reset.submit')}
            </button>
          )}
        </form>
      )}
      {done && token ? (
        <Link href={signInHref(next)} className="btn btn-primary">
          {t('reset.signIn')}
        </Link>
      ) : (
        <Link href={signInHref(next)} className="self-start text-sm underline">
          {t('reset.back')}
        </Link>
      )}
    </div>
  )
}
