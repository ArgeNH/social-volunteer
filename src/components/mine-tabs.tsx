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
      className="inline-flex max-w-full flex-wrap rounded-2xl bg-card p-1"
    >
      {tabs.map(([key, href, label]) => (
        <Link
          key={key}
          href={href}
          aria-current={key === current ? 'page' : undefined}
          className="inline-flex h-10 items-center rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap aria-[current=page]:bg-foreground aria-[current=page]:text-background sm:px-[18px] sm:text-base"
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
