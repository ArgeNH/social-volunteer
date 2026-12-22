'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { initials, isActive } from './nav-helpers'

import { LocaleSwitcher } from '@/components/locale-switcher'
import { useSession } from '@/features/auth/use-session'
import { isLanding, ORG_PATH } from '@/features/landing/audience'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { Link, usePathname } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'
import { BRAND } from '@/lib/brand'

export function SiteHeader() {
  const t = useTranslations('header')
  const locale = useLocale() as 'es' | 'en'
  const { status, user } = useSession()
  const tl = useTranslations('landing')
  const pathname = usePathname()
  const onLanding = isLanding(pathname)
  const forOrgs = pathname === ORG_PATH
  const [hasOrg, setHasOrg] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    if (status !== 'signedIn') return
    let active = true
    // A failed lookup just leaves the register link; the panel shows the truth.
    getMyOrganization(backend(locale))
      .then((org) => {
        if (active) setHasOrg(org !== null)
      })
      .catch(() => undefined)
    // Only shows the link: the page and its functions check it again. RLS returns just this row.
    void backend(locale)
      .from('profiles')
      .select('is_admin')
      .maybeSingle()
      .then(({ data }) => {
        if (active) setIsAdmin(data?.is_admin ?? false)
      })
    return () => {
      active = false
    }
  }, [status, locale])

  async function signOut() {
    await backend(locale).auth.signOut()
    // Full reload on purpose: every server and client component must see the new session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/${locale}`)
  }

  const navLink = (href: string, label: string) => (
    <Link
      key={href}
      href={href}
      aria-current={isActive(pathname, href) ? 'page' : undefined}
      className="whitespace-nowrap decoration-2 underline-offset-[6px] hover:underline aria-[current=page]:underline"
    >
      {label}
    </Link>
  )
  const userLinks = (
    <>
      {navLink('/favoritos', t('favorites'))}
      {navLink('/mis-postulaciones', t('myApplications'))}
      {hasOrg
        ? navLink('/organizacion', t('myOrganization'))
        : navLink('/organizacion/registro', t('registerOrganization'))}
      {isAdmin && navLink('/admin', t('admin'))}
    </>
  )
  const who = user?.name ?? user?.email ?? ''
  // The landing also holds the audience switch, and an admin has one more link: those need more
  // room before going inline.
  const roomy = onLanding || isAdmin
  const wide = roomy ? '2xl:flex' : 'xl:flex'
  const narrow = roomy ? '2xl:hidden' : 'xl:hidden'
  const signOutButton = (
    <button type="button" className="btn btn-sm btn-ghost-on-dark" onClick={() => void signOut()}>
      {t('signOut')}
    </button>
  )
  const mobileSignOutButton = (
    <button type="button" className="btn btn-sm btn-secondary" onClick={() => void signOut()}>
      {t('signOut')}
    </button>
  )

  return (
    <header
      className={`nav bg-indigo text-white print:hidden ${onLanding ? 'absolute inset-x-0 top-0 z-10' : ''}`}
    >
      <div
        className={`wrap flex flex-wrap items-center justify-between gap-x-2 gap-y-2 sm:gap-4 ${onLanding ? 'min-h-(--nav) py-3 xl:h-(--nav) xl:flex-nowrap xl:py-0' : 'min-h-(--nav) py-2.5 sm:h-(--nav) sm:flex-nowrap sm:py-0'}`}
      >
        <Link
          href="/"
          className="whitespace-nowrap text-xl font-bold"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {BRAND}
          <span className="text-sun">.</span>
        </Link>
        {onLanding && (
          // Below xl the switch takes its own row: inline, the header would scroll sideways.
          <nav
            aria-label={t('audience')}
            className="order-last flex w-full rounded-full border border-white/20 bg-white/10 p-1 xl:order-none xl:w-auto"
          >
            {(
              [
                ['/', 'volunteers', !forOrgs],
                [ORG_PATH, 'organizations', forOrgs],
              ] as const
            ).map(([href, label, active]) => (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex h-10 flex-1 items-center justify-center rounded-full px-[18px] text-[15px] font-semibold whitespace-nowrap ${active ? 'bg-white text-ink' : ''}`}
              >
                {t(label)}
              </Link>
            ))}
          </nav>
        )}
        {!onLanding && (
          // On <sm interior pages, Buscar and Impacto take a compact second row so signed-out and signed-in mobile visitors both see them without horizontal overflow.
          <div className="order-last flex w-full items-center gap-5 border-t border-white/15 pt-2 text-[14px] font-medium sm:order-none sm:ml-auto sm:w-auto sm:border-t-0 sm:pt-0 sm:text-[15px]">
            {navLink('/buscar', t('search'))}
            {navLink('/impacto', t('impact'))}
          </div>
        )}
        <nav
          aria-label={t('nav')}
          className="flex items-center gap-2 text-[15px] font-medium sm:gap-5"
        >
          {status === 'signedIn' && (
            <div className={`hidden items-center gap-5 ${wide}`}>{userLinks}</div>
          )}
          <span aria-hidden className="hidden h-7 w-px bg-white/35 sm:block" />
          <LocaleSwitcher />
          {status === 'loading' && <span className="inline-block h-8 w-24" aria-hidden />}
          {status === 'signedOut' && (
            <Link className="btn btn-sm btn-ghost-on-dark" href="/ingresar">
              {t('signIn')}
            </Link>
          )}
          {status === 'signedIn' && (
            <>
              {/* Below xl: a menu keeps the fixed-height header from wrapping or scrolling sideways; keyed by route so it closes after a pick. The panel is light, so its ring goes back to link blue. */}
              <details key={pathname} className={`relative ${narrow}`}>
                <summary className="btn btn-sm btn-ghost-on-dark list-none">{t('menu')}</summary>
                <div className="sticker absolute top-full right-0 z-20 mt-2 flex w-max flex-col items-start gap-3 p-4 text-foreground [&_:focus-visible]:outline-link">
                  {navLink('/perfil', t('profile'))}
                  {userLinks}
                  {mobileSignOutButton}
                </div>
              </details>
              <div className={`hidden items-center gap-4 ${wide}`}>
                <Link
                  href="/perfil"
                  aria-current={isActive(pathname, '/perfil') ? 'page' : undefined}
                  title={t('profile')}
                  className="inline-flex items-center gap-2 font-semibold decoration-2 underline-offset-[6px] hover:underline aria-[current=page]:underline"
                >
                  <span
                    aria-hidden
                    className="grid size-8 place-items-center rounded-full border-2 border-ink bg-sun text-[13px] font-bold text-ink"
                  >
                    {initials(who)}
                  </span>
                  {/* From lg up the name truncates instead of pushing the page wide. */}
                  <span className="max-w-40 truncate">{who || t('profile')}</span>
                  <span className="sr-only"> — {t('profile')}</span>
                </Link>
                {signOutButton}
              </div>
            </>
          )}
          {/* Signed in, the user links take this room; the hero carries the same action. */}
          {onLanding && status !== 'signedIn' && (
            <Link
              href={forOrgs ? '/organizacion/registro' : '/buscar'}
              className="btn btn-sun hidden md:inline-flex"
            >
              {forOrgs ? t('registerOrganization') : tl('primary')}
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
