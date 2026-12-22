'use client'

import { useTranslations } from 'next-intl'

/** Takes the map's place when it cannot load; the list still works. */
export function MapUnavailable() {
  const t = useTranslations('search')
  return (
    <p role="status" className="bg-card p-4 text-sm text-foreground">
      {t('mapUnavailable')}
    </p>
  )
}
