'use client'

import { useTranslations } from 'next-intl'

import { isLanding } from '@/features/landing/audience'
import { Link, usePathname } from '@/i18n/navigation'
import { BRAND } from '@/lib/brand'

/** The footer of every page but the landing, whose closing section carries these links. */
export function SiteFooter() {
  const t = useTranslations('footer')
  const tl = useTranslations('landing')
  if (isLanding(usePathname())) return null
  return (
    <footer className="bg-indigo text-white print:hidden">
      <div className="wrap flex flex-wrap items-center gap-x-6 gap-y-3 py-8 text-[15px]">
        <span
          style={{ fontFamily: 'var(--font-display)' }}
          className="text-[28px] font-extrabold tracking-[-0.03em]"
        >
          {BRAND}
          <span className="text-sun">.</span>
        </span>
        <span className="flex-1" />
        <Link href="/buscar" className="underline-offset-4 hover:underline">
          {tl('primary')}
        </Link>
        <Link href="/impacto" className="underline-offset-4 hover:underline">
          {t('impact')}
        </Link>
        <Link href="/privacidad" className="underline-offset-4 hover:underline">
          {t('privacy')}
        </Link>
        <Link href="/creditos" className="underline-offset-4 hover:underline">
          {tl('credits')}
        </Link>
        <span className="opacity-80">
          {BRAND} · {new Date().getFullYear()}
        </span>
      </div>
    </footer>
  )
}
