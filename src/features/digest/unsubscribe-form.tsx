'use client'

import { useTranslations } from 'next-intl'
import { useActionState, useEffect, useRef } from 'react'

import { confirmUnsubscribe } from './actions'

import { Manito } from '@/components/manito'
import { Link } from '@/i18n/navigation'

/** Asks before turning off the Weekly Digest. Without a valid token there is nothing to confirm. */
export function UnsubscribeForm({ token }: { token: string | null }) {
  const t = useTranslations('digestUnsubscribe')
  const heading = useRef<HTMLHeadingElement>(null)
  const [result, formAction, pending] = useActionState(
    confirmUnsubscribe,
    token ? null : { ok: false, reason: 'invalid' },
  )
  // Back to the question while sending, so that a repeated error is announced again.
  const state = pending || !result ? 'ask' : result.ok ? 'confirmed' : result.reason

  useEffect(() => {
    // The button that had the focus is gone or was disabled.
    if (token && result) heading.current?.focus()
  }, [token, result])

  return (
    <div className="panel flex flex-col items-start gap-5 bg-card p-6 sm:p-8">
      {state === 'confirmed' && <Manito pose="saluda" className="w-[88px]" />}
      <div role="status" className="flex flex-col gap-5">
        <h2
          ref={heading}
          tabIndex={-1}
          style={{ fontFamily: 'var(--font-display)' }}
          className="text-2xl font-extrabold text-foreground outline-none sm:text-3xl"
        >
          {t(`${state}Heading`)}
        </h2>
        <p className="text-base leading-relaxed text-muted">{t(`${state}Body`)}</p>
      </div>
      <div className="flex flex-wrap gap-3 pt-1">
        {state === 'ask' || state === 'error' ? (
          <form action={formAction}>
            <input type="hidden" name="token" value={token ?? ''} />
            <button type="submit" disabled={pending} className="btn btn-primary">
              {t(pending ? 'submitting' : 'confirm')}
            </button>
          </form>
        ) : (
          <Link href="/buscar" className="btn btn-primary">
            {t('explore')}
          </Link>
        )}
        <Link href="/perfil" className="btn btn-secondary">
          {t('goToProfile')}
        </Link>
      </div>
    </div>
  )
}
