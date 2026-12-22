'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { listFavoriteIds, setFavorite } from './favorites'

import { SignInLink } from '@/features/auth/sign-in-link'
import type { SessionState } from '@/features/auth/use-session'
import { backend } from '@/lib/backend/browser'

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      className="size-4 shrink-0"
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  )
}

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
  onToggle,
}: {
  opportunityId: string
  initial: boolean
  signedIn: boolean
  onToggle?: (saved: boolean) => void
}) {
  const t = useTranslations('favorites')
  const locale = useLocale() as 'es' | 'en'
  const [on, setOn] = useState(initial)
  const [failed, setFailed] = useState(false)

  const buttonClass = on
    ? 'btn btn-sm border-foreground bg-danger text-white hover:brightness-95 dark:text-ink'
    : 'btn btn-sm btn-secondary'

  if (!signedIn) {
    return (
      <SignInLink className="btn btn-sm btn-secondary">
        <HeartIcon filled={false} />
        <span>{t('save')}</span>
      </SignInLink>
    )
  }

  async function toggle() {
    const next = !on
    setOn(next)
    setFailed(false)
    try {
      await setFavorite(backend(locale), opportunityId, next)
      onToggle?.(next)
    } catch {
      setOn(!next)
      setFailed(true)
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" aria-pressed={on} onClick={() => void toggle()} className={buttonClass}>
        <HeartIcon filled={on} />
        <span>{on ? t('saved') : t('save')}</span>
      </button>
      {failed && (
        <span role="alert" className="text-sm text-danger">
          {t('error')}
        </span>
      )}
    </span>
  )
}
