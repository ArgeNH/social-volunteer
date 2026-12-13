import { renderDefaultOgImage } from '@/lib/og-image'
import { resolveLocale } from '@/lib/seo'

export const alt = 'Una Mano'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function OpenGraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  return renderDefaultOgImage(resolveLocale(locale))
}
