import type { Metadata } from 'next'
import { Atkinson_Hyperlegible, Gabarito } from 'next/font/google'
import { notFound } from 'next/navigation'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'

import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { pickClientMessages } from '@/i18n/client-messages'
import { routing } from '@/i18n/routing'
import { buildRootMetadata, resolveLocale } from '@/lib/seo'

import '../globals.css'

const display = Gabarito({
  variable: '--font-display',
  subsets: ['latin'],
})

const body = Atkinson_Hyperlegible({
  variable: '--font-body',
  weight: ['400', '700'],
  subsets: ['latin'],
})

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'meta' })
  return buildRootMetadata({ locale, title: t('title'), description: t('description') })
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  const messages = await getMessages({ locale })
  return (
    <html lang={locale} className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider messages={pickClientMessages(messages)}>
          <SiteHeader />
          {children}
          <SiteFooter />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
