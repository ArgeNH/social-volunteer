'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { LocaleSwitcher } from '@/components/locale-switcher'
import { useSession } from '@/features/auth/use-session'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { Link, usePathname } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'
import { BRAND } from '@/lib/brand'

export function SiteHeader() {
  const t = useTranslations('header')
  const locale = useLocale() as 'es' | 'en'
  const { status, user } = useSession()
  const tl = useTranslations('landing')
  const onLanding = usePathname() === '/'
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

  return (
    <header
      className={`nav border-b border-current/12 ${onLanding ? 'fixed inset-x-0 top-0 z-10 bg-background' : ''}`}
    >
      <div className="wrap flex h-(--nav) items-center justify-between gap-4">
        <Link
          href="/"
          className="whitespace-nowrap text-xl font-bold"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {BRAND}
          <span className="text-flag">.</span>
        </Link>
        {onLanding && (
          <nav
            aria-label={t('sections')}
            className="hidden items-center gap-8 text-[15px] font-medium whitespace-nowrap xl:flex"
          >
            <a className="underline-offset-4 hover:underline" href="#como-funciona">
              {t('how')}
            </a>
            <a className="underline-offset-4 hover:underline" href="#convocatorias">
              {t('calls')}
            </a>
            <a className="underline-offset-4 hover:underline" href="#preguntas">
              {t('faq')}
            </a>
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
              <Link className="underline" href="/favoritos">
                {t('favorites')}
              </Link>
              <Link className="underline" href="/mis-postulaciones">
                {t('myApplications')}
              </Link>
              <Link
                className="underline"
                href={hasOrg ? '/organizacion' : '/organizacion/registro'}
              >
                {t(hasOrg ? 'myOrganization' : 'registerOrganization')}
              </Link>
              {/* No room for the name on phones; from sm up it truncates instead of pushing the page wide. */}
              <span className="hidden max-w-40 truncate sm:inline">
                {user?.name ?? user?.email}
              </span>
              <button type="button" className="underline" onClick={() => void signOut()}>
                {t('signOut')}
              </button>
            </>
          )}
          {onLanding && (
            <Link href="/buscar" className="btn btn-primary hidden md:inline-flex">
              {tl('primary')}
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
