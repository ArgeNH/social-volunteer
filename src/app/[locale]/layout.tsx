import type { Metadata } from 'next'
import { Atkinson_Hyperlegible, Familjen_Grotesk } from 'next/font/google'
import { notFound } from 'next/navigation'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { getTranslations } from 'next-intl/server'

import { SiteHeader } from '@/components/site-header'
import { Link } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'

import '../globals.css'

const display = Familjen_Grotesk({
  variable: '--font-display',
  subsets: ['latin'],
  weight: ['500', '700'],
})

const body = Atkinson_Hyperlegible({
  variable: '--font-body',
  subsets: ['latin'],
  weight: ['400', '700'],
})

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return { title: t('title'), description: t('description') }
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  const t = await getTranslations({ locale, namespace: 'footer' })
  return (
    <html lang={locale} className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <SiteHeader />
          {children}
          <footer className="mx-auto w-full max-w-6xl px-4 py-6 text-sm sm:px-6">
            <Link href="/privacidad" className="underline underline-offset-2">
              {t('privacy')}
            </Link>
          </footer>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
