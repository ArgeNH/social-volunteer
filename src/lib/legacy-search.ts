import { routing } from '@/i18n/routing'

// The keys toSearchParams writes (src/features/search/filters.ts).
const SEARCH_KEYS = [
  'lat',
  'lng',
  'radius',
  'cause',
  'country',
  'region',
  'city',
  'mode',
  'from',
  'to',
]

/** Search links shared before the landing page (`/es?radius=25`) now live at `/es/buscar`. */
export function legacySearchRedirect(url: URL): URL | null {
  const locale = url.pathname.replace(/^\/|\/$/g, '')
  if (!(routing.locales as readonly string[]).includes(locale)) return null
  if (!SEARCH_KEYS.some((k) => url.searchParams.has(k))) return null
  const next = new URL(url)
  next.pathname = `/${locale}/buscar`
  return next
}
