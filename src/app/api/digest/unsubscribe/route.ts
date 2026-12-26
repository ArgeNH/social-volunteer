import { asLocale } from '@/features/applications/notify'
import { unsubscribeFromDigest } from '@/features/digest/unsubscribe'
import { adminBackend } from '@/lib/backend/admin'

/** Sent by the mail client itself (RFC 8058, one-click): the signed token is the authorization. */
export async function POST(request: Request): Promise<Response> {
  const token = new URL(request.url).searchParams.get('token') ?? undefined
  const result = await unsubscribeFromDigest(token, {
    db: adminBackend(),
    secret: process.env.JOB_SECRET ?? '',
  })
  if (result.ok) return new Response(null, { status: 200 })
  return new Response(null, { status: result.reason === 'invalid' ? 400 : 500 })
}

/** Mail clients without one-click open the same URL in a browser: ask there, change nothing here. */
export function GET(request: Request): Response {
  const params = new URL(request.url).searchParams
  const token = encodeURIComponent(params.get('token') ?? '')
  return new Response(null, {
    status: 307,
    headers: { Location: `/${asLocale(params.get('locale') ?? '')}/baja-resumen?token=${token}` },
  })
}
