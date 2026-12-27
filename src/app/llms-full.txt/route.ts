import { publicBackend } from '@/lib/backend/public-server'
import { buildLlmsFullTxt, createLlmsRouteResponse } from '@/lib/geo-llms'

export const revalidate = 900

export async function GET(): Promise<Response> {
  return createLlmsRouteResponse(() => publicBackend('es'), buildLlmsFullTxt)
}
