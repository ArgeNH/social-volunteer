'use client'

import { useTranslations } from 'next-intl'
import { useActionState } from 'react'

import { confirmUnsubscribe } from './actions'

import { Manito } from '@/components/manito'
import { Link } from '@/i18n/navigation'

/** Asks before turning off the Weekly Digest. Without a valid token there is nothing to confirm. */
export function UnsubscribeForm({ token }: { token: string | null }) {
  const t = useTranslations('digestUnsubscribe')
  const [result, formAction, pending] = useActionState(
    confirmUnsubscribe,
    token ? null : { ok: false, reason: 'invalid' },
  )
  const state = !result ? 'ask' : result.ok ? 'confirmed' : result.reason
  const canSubmit = state === 'ask' || state === 'error'

  return (
    <form action={formAction} className="panel flex flex-col items-start gap-5 bg-card p-6 sm:p-8">
      {state === 'confirmed' && <Manito pose="saluda" className="w-[88px]" />}
      <div role="status" className="flex flex-col gap-5">
        <h2
          style={{ fontFamily: 'var(--font-display)' }}
          className="text-2xl font-extrabold text-foreground sm:text-3xl"
        >
          {t(`${state}Heading`)}
        </h2>
        <p className="text-base leading-relaxed text-muted">{t(`${state}Body`)}</p>
      </div>
      <div className="flex flex-wrap gap-3 pt-1">
        {canSubmit ? (
          <>
            <input type="hidden" name="token" value={token ?? ''} />
            <button type="submit" disabled={pending} className="btn btn-primary">
              {t('confirm')}
            </button>
          </>
        ) : (
          <Link href="/buscar" className="btn btn-primary">
            {t('explore')}
          </Link>
        )}
        <Link href="/perfil" className="btn btn-secondary">
          {t('goToProfile')}
        </Link>
      </div>
    </form>
  )
}
