import { getOpportunity } from '@/features/opportunities/get-opportunity'
import { publicBackend } from '@/lib/backend/public-server'
import { renderOpportunityOgImage } from '@/lib/og-image'
import { resolveLocale } from '@/lib/seo'

export const alt = 'Una Mano'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function OpportunityOpenGraphImage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>
}) {
  const { locale: rawLocale, id } = await params
  const locale = resolveLocale(rawLocale)

  let opp = null
  try {
    opp = await getOpportunity(publicBackend(locale), id)
  } catch {
    opp = null
  }

  return renderOpportunityOgImage(locale, opp)
}
