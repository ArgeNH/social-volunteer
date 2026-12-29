'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState, useSyncExternalStore } from 'react'

import { initials, isActive } from './nav-helpers'

import { BrandMark } from '@/components/brand-mark'
import { LocaleSwitcher } from '@/components/locale-switcher'
import { useSession } from '@/features/auth/use-session'
import { ORG_PATH } from '@/features/landing/audience'
import { getMyOrganization } from '@/features/organizations/get-my-organization'
import { Link, usePathname } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'
import { BRAND } from '@/lib/brand'

type NavLink = [href: string, label: string]

const noChanges = () => () => undefined

export function SiteHeader() {
  const t = useTranslations('header')
  const locale = useLocale() as 'es' | 'en'
  const { status, user } = useSession()
  const pathname = usePathname()
  // Undefined until the answer arrives, so nobody is shown the wrong link meanwhile.
  const [hasOrg, setHasOrg] = useState<boolean>()
  const [isAdmin, setIsAdmin] = useState(false)
  // Whether this browser keeps a session: a hint, known before the backend answers. Null: no idea.
  const likelySignedIn = useSyncExternalStore(
    noChanges,
    () => backend(locale).auth.$store.get().likelySignedIn,
    () => null,
  )

  useEffect(() => {
    if (status !== 'signedIn') return
    let active = true
    // After a failed lookup, the panel shows the truth: it also offers to register.
    getMyOrganization(backend(locale))
      .then((org) => {
        if (active) setHasOrg(org !== null)
      })
      .catch(() => {
        if (active) setHasOrg(true)
      })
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

  const signedIn = status === 'signedIn' || (status === 'loading' && likelySignedIn === true)
  const signedOut = status === 'signedOut' || (status === 'loading' && likelySignedIn === false)
  const pages: NavLink[] = [
    ['/buscar', t('search')],
    ['/impacto', t('impact')],
    [ORG_PATH, t('forOrganizations')],
  ]
  const favorites: NavLink = ['/favoritos', t('favorites')]
  const mine: NavLink[] = [
    ['/mis-postulaciones', t('myApplications')],
    ['/perfil', t('profile')],
    ...(hasOrg === undefined
      ? []
      : [
          hasOrg
            ? (['/organizacion', t('myOrganization')] satisfies NavLink)
            : (['/organizacion/registro', t('registerOrganization')] satisfies NavLink),
        ]),
    ...(isAdmin ? [['/admin', t('admin')] satisfies NavLink] : []),
  ]
  // Keeps the place of the organization's link in an open panel.
  const orgPending = signedIn && hasOrg === undefined
  const link = ([href, label]: NavLink, className: string) => (
    <Link
      key={href}
      href={href}
      aria-current={isActive(pathname, href) ? 'page' : undefined}
      className={className}
      // A link to the same page, such as a search without its filters, keeps the header as it is.
      onClick={(e) => {
        e.currentTarget.closest('details')?.removeAttribute('open')
        e.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
      }}
    >
      {label}
    </Link>
  )
  const inline =
    'inline-flex min-h-11 items-center whitespace-nowrap decoration-3 underline-offset-[7px] hover:underline aria-[current=page]:underline'
  const row =
    'flex min-h-14 items-center border-b border-foreground/25 font-display text-2xl font-bold decoration-3 underline-offset-[7px] aria-[current=page]:underline'
  const accountRow =
    'flex min-h-11 items-center decoration-3 underline-offset-[7px] hover:underline aria-[current=page]:underline'
  const who = user?.name ?? user?.email ?? ''

  return (
    <header
      className={`relative z-20 print:hidden ${pathname === ORG_PATH ? 'bg-soft' : 'bg-background'}`}
    >
      <div className="wrap flex min-h-(--nav) items-center gap-x-6 py-2.5 font-bold max-[359px]:gap-x-2">
        <Link
          href="/"
          className="mr-auto inline-flex min-h-11 items-center gap-2.5 font-display text-[27px] font-black whitespace-nowrap max-[359px]:text-2xl lg:mr-0"
        >
          <BrandMark className="h-8 w-7 flex-none" />
          {BRAND}
        </Link>
        <nav aria-label={t('nav')} className="mr-auto hidden gap-x-[22px] lg:flex">
          {pages.map((l) => link(l, inline))}
        </nav>
        <LocaleSwitcher />
        {/* As wide as its widest content, so nothing moves when the session arrives. */}
        <div className="hidden min-h-11 min-w-38 items-center justify-end gap-x-6 lg:flex">
          {signedOut && link(['/ingresar', t('signIn')], inline)}
          {signedIn && (
            <>
              {link(favorites, inline)}
              <button
                type="button"
                popoverTarget="account-menu"
                aria-label={t('account')}
                className="flex-none rounded-full"
              >
                {/* Inside, so the focus ring keeps the colour that shows on the band. */}
                <span className="grid size-11 place-items-center rounded-full bg-accent text-[15px] text-on-accent">
                  {who && initials(who)}
                </span>
              </button>
              {/* Keyed by route so it closes after a pick. The browser closes it on Escape or outside. */}
              <div
                key={`account${pathname}`}
                id="account-menu"
                popover="auto"
                className="absolute inset-auto top-(--nav) right-[max(var(--gut),calc(50%-640px))] w-72 rounded-[26px_6px_26px_26px] bg-night px-6 py-5 text-foreground"
              >
                {who && <p className="mb-2 truncate text-sm text-muted">{who}</p>}
                <nav aria-label={t('account')}>
                  {mine.map((l) => link(l, accountRow))}
                  {orgPending && <div className="min-h-11" />}
                </nav>
                <button
                  type="button"
                  className="btn btn-primary mt-3 w-full"
                  onClick={() => void signOut()}
                >
                  {t('signOut')}
                </button>
              </div>
            </>
          )}
        </div>
        {/* Keyed by route so it closes after a pick. */}
        <details key={`menu${pathname}`} className="group lg:hidden">
          <summary className="btn btn-primary list-none px-4 [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">{t('menu')}</span>
            <span className="hidden group-open:inline">{t('closeMenu')}</span>
          </summary>
          <nav
            aria-label={t('nav')}
            className="absolute inset-x-3 top-full rounded-[26px_6px_26px_26px] bg-night px-6 pt-2.5 pb-6 text-foreground"
          >
            {[...pages, ...(signedIn ? [favorites, ...mine] : [])].map((l) => link(l, row))}
            {orgPending && <div className="min-h-14" />}
            {signedOut && link(['/ingresar', t('signIn')], row)}
            {signedIn && (
              <button
                type="button"
                className="btn btn-primary mt-5 h-[54px] w-full text-lg"
                onClick={() => void signOut()}
              >
                {t('signOut')}
              </button>
            )}
          </nav>
        </details>
      </div>
    </header>
  )
}
