'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { FavoriteButton } from './favorite-button'

import { Manito } from '@/components/manito'
import { useSession } from '@/features/auth/use-session'
import { Link, useRouter } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'
import type { Cause } from '@/lib/causes'

interface Saved {
  id: string
  title: string
  cause: Cause
  org: string
}

export function FavoritesList() {
  const t = useTranslations('favorites')
  const tc = useTranslations('causes')
  const locale = useLocale() as 'es' | 'en'
  const router = useRouter()
  const { status } = useSession()
  const [rows, setRows] = useState<Saved[] | 'error' | null>(null)

  useEffect(() => {
    if (status === 'signedOut') router.replace('/ingresar')
    if (status !== 'signedIn') return
    let active = true
    void backend(locale)
      .from('favorites')
      .select(
        'created_at, opportunity:opportunities!inner(id, title, cause, organization:organizations!inner(name))',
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
              })),
        )
      })
    return () => {
      active = false
    }
  }, [status, locale, router])

  if (rows === null) return <p role="status">{t('loading')}</p>
  if (rows === 'error') return <p role="alert">{t('loadError')}</p>
  if (rows.length === 0)
    return (
      <div className="flex flex-col items-start gap-2">
        <Manito pose="saluda" className="w-40" />
        <p>{t('empty')}</p>
        <Link href="/buscar" className="underline underline-offset-2">
          {t('search')}
        </Link>
      </div>
    )
  return (
    <ul className="flex flex-col">
      {rows.map((r) => (
        <li key={r.id} className="border-t-2 border-foreground py-4 first:border-t-0 first:pt-0">
          <p className="text-xs font-bold uppercase tracking-wide">{tc(r.cause)}</p>
          <h2 className="mt-1 text-lg font-bold leading-snug">
            <Link href={`/voluntariados/${r.id}`} className="underline-offset-2 hover:underline">
              {r.title}
            </Link>
          </h2>
          <p className="text-sm">{r.org}</p>
          <div className="mt-3">
            <FavoriteButton opportunityId={r.id} initial signedIn />
          </div>
        </li>
      ))}
    </ul>
  )
}
