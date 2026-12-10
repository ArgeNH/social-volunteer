'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { backend } from '@/lib/backend/browser'

/** Number of opportunities the visitor can see (RLS: published by verified organizations). */
export function OpportunityCount() {
  const t = useTranslations('home')
  const locale = useLocale() as 'es' | 'en'
  const [count, setCount] = useState<number | null>(null)
  useEffect(() => {
    void backend(locale)
      .from('opportunities')
      .select('id', { count: 'exact', head: true })
      .then(({ count: c }) => {
        setCount(c ?? 0)
      })
  }, [locale])
  return (
    <p className="text-lg font-bold" aria-live="polite">
      {count === null ? ' ' : t('count', { count })}
    </p>
  )
}
