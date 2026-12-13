import { publicBackend } from '@/lib/backend/public-server'
import { getSiteUrl } from '@/lib/env'
import { buildLlmsFullTxt, loadLlmsOpportunities, type LlmsOpportunity } from '@/lib/geo-llms'

export const revalidate = 900

export async function GET(): Promise<Response> {
  let opportunities: LlmsOpportunity[] = []
  try {
    opportunities = await loadLlmsOpportunities(publicBackend('es'))
  } catch {
    opportunities = []
  }

  return new Response(buildLlmsFullTxt(getSiteUrl(), opportunities), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
}
