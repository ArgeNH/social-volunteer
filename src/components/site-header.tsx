'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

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

  useEffect(() => {
    if (status !== 'signedIn') return
    let active = true
    // A failed lookup just leaves the register link; the panel shows the truth.
    getMyOrganization(backend(locale))
      .then((org) => {
        if (active) setHasOrg(org !== null)
      })
      .catch(() => undefined)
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

  const userLinks = (
    <>
      <Link className="underline" href="/favoritos">
        {t('favorites')}
      </Link>
      <Link className="underline" href="/mis-postulaciones">
        {t('myApplications')}
      </Link>
      <Link className="underline" href={hasOrg ? '/organizacion' : '/organizacion/registro'}>
        {t(hasOrg ? 'myOrganization' : 'registerOrganization')}
      </Link>
    </>
  )
  const signOutButton = (
    <button type="button" className="underline" onClick={() => void signOut()}>
      {t('signOut')}
    </button>
  )

  return (
    <header
      className={`nav ${onLanding ? 'absolute inset-x-0 top-0 z-10 bg-indigo text-white' : 'border-b border-current/12'}`}
    >
      <div
        className={`wrap flex items-center justify-between gap-4 ${onLanding ? 'min-h-(--nav) flex-wrap py-3 xl:h-(--nav) xl:flex-nowrap xl:py-0' : 'h-(--nav)'}`}
      >
        <Link
          href="/"
          className="whitespace-nowrap text-xl font-bold"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {BRAND}
          <span className={onLanding ? 'text-sun' : 'text-indigo dark:text-sun'}>.</span>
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
        <nav className="flex items-center gap-3 sm:gap-4">
          <LocaleSwitcher />
          {status === 'loading' && <span className="inline-block h-8 w-24" aria-hidden />}
          {status === 'signedOut' && (
            <Link className="underline" href="/ingresar">
              {t('signIn')}
            </Link>
          )}
          {status === 'signedIn' && (
            <>
              {/* Phones: a menu keeps the fixed-height header from scrolling sideways; keyed by route so it closes after a pick. */}
              <details key={pathname} className="relative lg:hidden">
                <summary className="cursor-pointer list-none rounded px-1 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link">
                  {t('menu')}
                </summary>
                <div className="absolute right-0 top-full z-20 mt-2 flex w-max flex-col items-start gap-3 rounded-2xl border border-current/20 bg-background p-4 text-foreground">
                  {userLinks}
                  {signOutButton}
                </div>
              </details>
              <div className="hidden items-center gap-4 lg:flex">
                {userLinks}
                {/* From lg up the name truncates instead of pushing the page wide. */}
                <span className="max-w-40 truncate">{user?.name ?? user?.email}</span>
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
