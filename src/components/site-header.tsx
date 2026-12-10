'use client'

import { useLocale, useTranslations } from 'next-intl'

import { LocaleSwitcher } from '@/components/locale-switcher'
import { useSession } from '@/features/auth/use-session'
import { Link } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'
import { BRAND } from '@/lib/brand'

export function SiteHeader() {
  const t = useTranslations('header')
  const locale = useLocale() as 'es' | 'en'
  const { status, user } = useSession()

  async function signOut() {
    await backend(locale).auth.signOut()
    // Full reload on purpose: every server and client component must see the new session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/${locale}`)
  }

  return (
    <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
      <Link
        href="/"
        className="whitespace-nowrap text-xl font-bold"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {BRAND}
        <span className="text-flag">.</span>
      </Link>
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
            {/* No room for the name on phones; from sm up it truncates instead of pushing the page wide. */}
            <span className="hidden max-w-40 truncate sm:inline">{user?.name ?? user?.email}</span>
            <button type="button" className="underline" onClick={() => void signOut()}>
              {t('signOut')}
            </button>
          </>
        )}
      </nav>
    </header>
  )
}
