'use client'

import { useLocale, useTranslations } from 'next-intl'

import { usePathname, useRouter } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'

export function LocaleSwitcher() {
  const t = useTranslations('localeSwitcher')
  const locale = useLocale()
  const pathname = usePathname()
  const router = useRouter()

  // Two languages: the button offers the other one.
  const other = routing.locales.find((l) => l !== locale) ?? routing.defaultLocale

  return (
    <button
      type="button"
      lang={other}
      aria-label={t(other)}
      onClick={() => {
        router.replace(`${pathname}${window.location.search}`, { locale: other })
      }}
      className="grid size-11 place-items-center font-bold underline-offset-[7px] hover:underline"
    >
      {other.toUpperCase()}
    </button>
  )
}
