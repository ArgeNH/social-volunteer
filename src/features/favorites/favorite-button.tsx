'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { listFavoriteIds, setFavorite } from './favorites'

import type { SessionState } from '@/features/auth/use-session'
import { Link } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'

const STYLE =
  'inline-flex items-center gap-1 rounded-full border border-current px-3 py-1 text-sm font-bold aria-pressed:bg-danger aria-pressed:text-white dark:aria-pressed:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link'

/** The signed-in user's favorite ids; null while loading or signed out. Call once per page. */
export function useFavoriteIds(status: SessionState['status']): Set<string> | null {
  const locale = useLocale() as 'es' | 'en'
  const [ids, setIds] = useState<Set<string> | null>(null)
  useEffect(() => {
    if (status !== 'signedIn') return
    let active = true
    void listFavoriteIds(backend(locale))
      .catch(() => new Set<string>())
      .then((next) => {
        if (active) setIds(next)
      })
    return () => {
      active = false
    }
  }, [status, locale])
  return status === 'signedIn' ? ids : null
}

export function FavoriteButton({
  opportunityId,
  initial,
  signedIn,
}: {
  opportunityId: string
  initial: boolean
  signedIn: boolean
}) {
  const t = useTranslations('favorites')
  const locale = useLocale() as 'es' | 'en'
  const [on, setOn] = useState(initial)
  const [failed, setFailed] = useState(false)

  if (!signedIn) {
    return (
      <Link href="/ingresar" className={STYLE}>
        ♡ {t('save')}
      </Link>
    )
  }

  async function toggle() {
    const next = !on
    setOn(next)
    setFailed(false)
    try {
      await setFavorite(backend(locale), opportunityId, next)
    } catch {
      setOn(!next)
      setFailed(true)
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" aria-pressed={on} onClick={() => void toggle()} className={STYLE}>
        {on ? '♥' : '♡'} {on ? t('saved') : t('save')}
      </button>
      {failed && (
        <span role="alert" className="text-sm">
          {t('error')}
        </span>
      )}
    </span>
  )
}
