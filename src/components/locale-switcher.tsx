'use client'

import { useLocale, useTranslations } from 'next-intl'

import { usePathname, useRouter } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'

export function LocaleSwitcher() {
  const t = useTranslations('localeSwitcher')
  const locale = useLocale()
  const pathname = usePathname()
  const router = useRouter()

  function switchTo(nextLocale: Locale) {
    if (nextLocale === locale) return
    const search = typeof window !== 'undefined' ? window.location.search : ''
    router.replace(`${pathname}${search}`, { locale: nextLocale })
  }

  return (
    <div
      role="group"
      aria-label={t('label')}
      className="inline-flex items-center gap-0.5 rounded-full border-2 border-white/35 bg-ink/45 p-0.5"
    >
      {routing.locales.map((l) => {
        const active = l === locale
        return (
          <button
            key={l}
            type="button"
            aria-pressed={active}
            aria-label={t(l)}
            onClick={() => {
              switchTo(l)
            }}
            className={`h-7 min-w-9 rounded-full px-2.5 text-[13px] font-bold transition-colors ${
              active ? 'bg-sun text-ink' : 'text-white/85 hover:bg-white/10 hover:text-white'
            }`}
          >
            {l.toUpperCase()}
          </button>
        )
      })}
    </div>
  )
}
