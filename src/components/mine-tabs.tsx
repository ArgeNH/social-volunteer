import { useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'

/** The band's switch between the two "my things" pages. */
export function MineTabs({ current }: { current: 'applications' | 'favorites' }) {
  const ta = useTranslations('applications')
  const tf = useTranslations('favorites')
  const tabs = [
    ['applications', '/mis-postulaciones', ta('mineTitle')],
    ['favorites', '/favoritos', tf('title')],
  ] as const
  return (
    <nav
      aria-label={ta('mineNav')}
      className="flex rounded-full border border-white/20 bg-white/10 p-1"
    >
      {tabs.map(([key, href, label]) => (
        <Link
          key={key}
          href={href}
          aria-current={key === current ? 'page' : undefined}
          className="inline-flex h-10 items-center rounded-full px-[18px] font-semibold whitespace-nowrap aria-[current=page]:bg-white aria-[current=page]:text-ink"
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
