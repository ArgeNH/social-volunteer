'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { FavoriteButton } from './favorite-button'

import { Manito } from '@/components/manito'
import { signInHref } from '@/features/auth/next-path'
import { useSession } from '@/features/auth/use-session'
import { Link, useRouter } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'
import { CAUSE_COLORS, type Cause } from '@/lib/causes'
import { isSeveralCities } from '@/lib/public-call'

interface Saved {
  id: string
  title: string
  cause: Cause
  org: string
  city: string | null
  isRemote: boolean
  severalCities: boolean
}

export function FavoritesList() {
  const t = useTranslations('favorites')
  const tc = useTranslations('causes')
  const ts = useTranslations('search')
  const locale = useLocale() as 'es' | 'en'
  const router = useRouter()
  const { status } = useSession()
  const [rows, setRows] = useState<Saved[] | 'error' | null>(null)

  useEffect(() => {
    if (status === 'signedOut') router.replace(signInHref('/favoritos'))
    if (status !== 'signedIn') return
    let active = true
    void backend(locale)
      .from('favorites')
      .select(
        'created_at, opportunity:opportunities!inner(id, title, cause, city, lat, is_remote, organization:organizations!inner(name))',
      )
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return
        // RLS hides opportunities that are no longer published; the inner join drops them.
        setRows(
          error
            ? 'error'
            : data.map(({ opportunity: o }) => ({
                id: o.id,
                title: o.title,
                cause: o.cause,
                org: o.organization.name,
                city: o.city,
                isRemote: o.is_remote,
                severalCities: isSeveralCities(o),
              })),
        )
      })
    return () => {
      active = false
    }
  }, [status, locale, router])

  if (rows === null)
    return (
      <div role="status" className="grid gap-4 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="h-44 animate-pulse rounded-[20px] border-2 border-foreground/20 bg-soft"
          />
        ))}
        <span className="sr-only">{t('loading')}</span>
      </div>
    )
  // The route's error page takes over; its retry remounts this list and loads it again.
  if (rows === 'error') throw new Error('favorites failed')
  if (rows.length === 0)
    return (
      <div className="flex flex-col items-start gap-3">
        <Manito pose="saluda" className="w-40" />
        <p className="text-muted">{t('empty')}</p>
        <Link href="/buscar" className="btn btn-primary">
          {t('search')}
        </Link>
      </div>
    )
  return (
    <ul className="grid gap-5 sm:grid-cols-2">
      {rows.map((r) => (
        <li
          key={r.id}
          className="lift flex flex-col overflow-hidden rounded-[20px] border-2 border-foreground bg-card shadow-[4px_4px_0_var(--foreground)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-foreground/15 bg-soft px-4 py-2 text-[13px] font-semibold">
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ background: CAUSE_COLORS[r.cause] }}
              />
              {tc(r.cause)}
            </span>
            <span className="text-muted">
              {r.isRemote ? ts('remote') : r.severalCities ? ts('severalCities') : (r.city ?? '')}
            </span>
          </div>
          <div className="flex flex-1 flex-col gap-2 p-4">
            <h2
              className="text-[20px] leading-snug font-bold"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <Link href={`/voluntariados/${r.id}`} className="underline-offset-2 hover:underline">
                {r.title}
              </Link>
            </h2>
            <p className="text-sm text-muted">{r.org}</p>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
              <FavoriteButton
                opportunityId={r.id}
                initial
                signedIn
                onToggle={(saved) => {
                  if (!saved) {
                    setRows((prev) =>
                      Array.isArray(prev) ? prev.filter((item) => item.id !== r.id) : prev,
                    )
                  }
                }}
              />
              <Link href={`/voluntariados/${r.id}`} className="btn btn-sm btn-primary">
                {t('search') === 'Find opportunities' ? 'View' : 'Ver ficha'}
              </Link>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
