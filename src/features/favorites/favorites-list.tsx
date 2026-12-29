'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { FavoriteButton } from './favorite-button'

import { CauseHand } from '@/components/cause-hand'
import { Manito } from '@/components/manito'
import { signInHref } from '@/features/auth/next-path'
import { Link, useRouter } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'
import { type Cause } from '@/lib/causes'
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
  const [rows, setRows] = useState<Saved[] | 'error' | null>(null)

  useEffect(() => {
    let active = true
    const load = async () => {
      const client = backend(locale)
      // Not useSession: it waits for the profile, which the header already takes care of.
      const { data: auth, error: authError } = await client.auth.getSession()
      if (!active) return
      // Signed out is no error: this is a failed read, and the error page can retry it.
      if (authError) throw authError
      if (!auth.session) {
        router.replace(signInHref('/favoritos'))
        return
      }
      const { data, error } = await client
        .from('favorites')
        .select(
          'created_at, opportunity:opportunities!inner(id, title, cause, city, lat, is_remote, organization:organizations!inner(name))',
        )
        .order('created_at', { ascending: false })
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- the cleanup may run while it loads.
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
    }
    load().catch(() => {
      if (active) setRows('error')
    })
    return () => {
      active = false
    }
  }, [locale, router])

  if (rows === null)
    return (
      <div role="status" className="grid gap-5 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-[188px] animate-pulse leaf bg-soft ${i > 1 ? 'max-sm:hidden' : ''}`}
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
        <li key={r.id} className="lift flex flex-col overflow-hidden leaf bg-background">
          <div className="flex items-center justify-between gap-2 border-b border-foreground/15 bg-soft px-4 py-2 text-[13px] font-semibold">
            <span className="inline-flex items-center gap-2">
              <CauseHand cause={r.cause} icon className="h-7 flex-none" />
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
                {t('view')}
              </Link>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
