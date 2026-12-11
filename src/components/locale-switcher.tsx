'use client'

import { useLocale, useTranslations } from 'next-intl'

import { usePathname, useRouter } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'

export function LocaleSwitcher() {
  const t = useTranslations('localeSwitcher')
  const locale = useLocale()
  const pathname = usePathname()
  const router = useRouter()
  return (
    <label className="flex items-center gap-2 self-end text-sm">
      {/* Visible from sm up; on phones the select keeps its accessible name. */}
      <span className="sr-only sm:not-sr-only">{t('label')}</span>
      <select
        className="rounded-xl border border-current bg-transparent px-2 py-1 focus-visible:outline-2 focus-visible:outline-link *:bg-background *:text-foreground"
        value={locale}
        onChange={(e) => {
          router.replace(pathname, { locale: e.target.value })
        }}
      >
        {routing.locales.map((l) => (
          <option key={l} value={l}>
            {t(l)}
          </option>
        ))}
      </select>
    </label>
  )
}
