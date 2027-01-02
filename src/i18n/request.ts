import { locale as rootLocale } from 'next/root-params'
import { hasLocale } from 'next-intl'
import { getRequestConfig } from 'next-intl/server'

import { routing } from './routing'

export default getRequestConfig(async ({ locale: override }) => {
  const requested = override ?? (await rootLocale())
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale
  const messages = (await import(`../../messages/${locale}.json`)) as {
    default: Record<string, unknown>
  }
  // The deployed server may report no time zone, and next-intl logs an error without one.
  return { locale, messages: messages.default, timeZone: 'America/Bogota' }
})
