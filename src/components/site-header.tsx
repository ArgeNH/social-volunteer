'use client'

import { useLocale, useTranslations } from 'next-intl'

import { LocaleSwitcher } from '@/components/locale-switcher'
import { useSession } from '@/features/auth/use-session'
import { Link } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'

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
    <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-6 py-4">
      <Link href="/" className="text-xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
        Cerca<span className="text-flag">.</span>
      </Link>
      <nav className="flex items-center gap-4">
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
            <span>{user?.name ?? user?.email}</span>
            <button type="button" className="underline" onClick={() => void signOut()}>
              {t('signOut')}
            </button>
          </>
        )}
      </nav>
    </header>
  )
}
