import { useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'
import { BRAND } from '@/lib/brand'

export function SiteFooter() {
  const t = useTranslations('footer')
  const tl = useTranslations('landing')
  return (
    <footer className="overflow-hidden bg-pink pt-[60px] pb-[34px] text-plum print:hidden">
      <div className="wrap">
        <p
          aria-hidden
          className="mb-5 font-display text-[clamp(70px,19.6vw,252px)] leading-[0.86] font-black tracking-[-0.05em] whitespace-nowrap"
        >
          {BRAND}
        </p>
        <nav
          aria-label={t('nav')}
          className="flex flex-wrap gap-x-6 text-[15px] [&>*]:inline-flex [&>*]:min-h-11 [&>*]:items-center [&>a]:underline [&>a]:underline-offset-4"
        >
          <Link href="/buscar">{tl('primary')}</Link>
          <Link href="/impacto">{t('impact')}</Link>
          <Link href="/favoritos">{tl('how3Favorites')}</Link>
          <Link href="/privacidad">{t('privacy')}</Link>
          <Link href="/creditos">{tl('credits')}</Link>
          <span>
            {BRAND} · {new Date().getFullYear()}
          </span>
        </nav>
      </div>
    </footer>
  )
}
