'use client'

import { useTranslations } from 'next-intl'

import { isLanding } from '@/features/landing/audience'
import { Link, usePathname } from '@/i18n/navigation'

/** The plain footer of every page but the landing, whose closing section carries these links. */
export function SiteFooter() {
  const t = useTranslations('footer')
  if (isLanding(usePathname())) return null
  return (
    <footer className="wrap py-6 text-sm">
      <Link href="/privacidad" className="underline underline-offset-2">
        {t('privacy')}
      </Link>
    </footer>
  )
}
