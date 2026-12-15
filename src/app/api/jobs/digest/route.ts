import { timingSafeEqual } from 'node:crypto'

import { runDigest } from '@/features/digest/run-digest'
import { adminBackend } from '@/lib/backend/admin'
import { sendEmail } from '@/lib/email'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.JOB_SECRET ?? ''
  const expected = Buffer.from(secret)
  const given = Buffer.from(request.headers.get('x-job-secret') ?? '')
  // Unset or empty secret means the job is not configured: always 401.
  if (
    expected.length === 0 ||
    given.length !== expected.length ||
    !timingSafeEqual(given, expected)
  )
    return new Response(null, { status: 401 })

  try {
    return Response.json(
      await runDigest({ db: adminBackend(), send: sendEmail, jobSecret: secret }),
    )
  } catch (e) {
    console.error('[digest] failed', e)
    return new Response(null, { status: 500 })
  }
}
