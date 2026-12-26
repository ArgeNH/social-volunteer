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

  const signedIn = status === 'signedIn'
  const pages = onLanding
    ? ([
        ['/', t('volunteers')],
        [ORG_PATH, t('organizations')],
      ] as const)
    : ([
        ['/buscar', t('search')],
        ['/impacto', t('impact')],
      ] as const)
  const mine = [
    ['/favoritos', t('favorites')],
    ['/mis-postulaciones', t('myApplications')],
    hasOrg
      ? ['/organizacion', t('myOrganization')]
      : ['/organizacion/registro', t('registerOrganization')],
    ...(isAdmin ? [['/admin', t('admin')]] : []),
  ] as [href: string, label: string][]
  const links = [...pages, ...(signedIn ? mine : [])]
  const link = ([href, label]: readonly [string, string], className: string) => (
    <Link
      key={href}
      href={href}
      aria-current={isActive(pathname, href) ? 'page' : undefined}
      className={className}
      // A link to the same page, such as a search without its filters, keeps the header as it is.
      onClick={(e) => e.currentTarget.closest('details')?.removeAttribute('open')}
    >
      {label}
    </Link>
  )
  const inline =
    'inline-flex min-h-11 items-center whitespace-nowrap decoration-3 underline-offset-[7px] hover:underline aria-[current=page]:underline'
  const row =
    'flex min-h-14 items-center border-b border-white/25 font-display text-2xl font-bold decoration-3 underline-offset-[7px] aria-[current=page]:underline'
  const who = user?.name ?? user?.email ?? ''
  // Signed in there are more links, and more still for an admin: those need more room to go inline.
  const [wide, narrow, brand] = !signedIn
    ? ['lg:flex', 'lg:hidden', 'lg:mr-0']
    : isAdmin
      ? ['2xl:flex', '2xl:hidden', '2xl:mr-0']
      : ['xl:flex', 'xl:hidden', 'xl:mr-0']
  const action = forOrgs
    ? (['/organizacion/registro', t('registerOrganization')] as const)
    : (['/buscar', tl('primary')] as const)

  return (
    <header className={`relative z-20 text-plum print:hidden ${forOrgs ? 'bg-sky' : 'bg-pink'}`}>
      <div className="wrap flex min-h-(--nav) items-center gap-x-6 py-2.5 font-bold">
        <Link
          href="/"
          className={`mr-auto inline-flex min-h-11 items-center font-display text-[27px] font-black whitespace-nowrap ${brand}`}
        >
          {BRAND}
        </Link>
        <nav aria-label={t('nav')} className={`mr-auto hidden gap-x-[22px] ${wide}`}>
          {links.map((l) => link(l, inline))}
        </nav>
        <LocaleSwitcher />
        {status === 'loading' && <span className="hidden h-8 w-20 lg:block" aria-hidden />}
        <div className={`hidden items-center gap-x-6 ${wide}`}>
          {status === 'signedOut' && link(['/ingresar', t('signIn')], inline)}
          {signedIn && (
            <>
              <Link
                href="/perfil"
                aria-current={isActive(pathname, '/perfil') ? 'page' : undefined}
                title={t('profile')}
                className={`${inline} gap-2`}
              >
                <span
                  aria-hidden
                  className="grid size-8 place-items-center rounded-full bg-plum text-[13px] text-white"
                >
                  {initials(who)}
                </span>
                {/* A long name truncates instead of pushing the page wide. */}
                <span className="max-w-32 truncate">{who || t('profile')}</span>
                <span className="sr-only"> — {t('profile')}</span>
              </Link>
              <button type="button" className={inline} onClick={() => void signOut()}>
                {t('signOut')}
              </button>
            </>
          )}
          {onLanding && !signedIn && link(action, 'btn btn-primary')}
        </div>
        {/* Keyed by route so it closes after a pick. */}
        <details key={pathname} className={`group ${narrow}`}>
          <summary className="btn btn-primary list-none px-4 [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">{t('menu')}</span>
            <span className="hidden group-open:inline">{t('closeMenu')}</span>
          </summary>
          <nav
            aria-label={t('nav')}
            className="absolute inset-x-3 top-full rounded-[26px_6px_26px_26px] bg-plum px-6 pt-2.5 pb-6 text-white"
          >
            {links.map((l) => link(l, row))}
            {signedIn && link(['/perfil', t('profile')], row)}
            {signedIn ? (
              <button
                type="button"
                className="btn btn-primary mt-5 h-[54px] w-full text-lg"
                onClick={() => void signOut()}
              >
                {t('signOut')}
              </button>
            ) : (
              <>
                {status === 'signedOut' && link(['/ingresar', t('signIn')], row)}
                {link(action, 'btn btn-primary mt-5 h-[54px] w-full text-lg')}
              </>
            )}
          </nav>
        </details>
      </div>
    </header>
  )
}
