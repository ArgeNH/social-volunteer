import { timingSafeEqual } from 'node:crypto'

import { runReminders } from '@/features/applications/reminders'
import { adminBackend } from '@/lib/backend/admin'
import { sendApplicationEmail } from '@/lib/email'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  const expected = Buffer.from(process.env.JOB_SECRET ?? '')
  const given = Buffer.from(request.headers.get('x-job-secret') ?? '')
  // Unset or empty secret means the job is not configured: always 401.
  if (
    expected.length === 0 ||
    given.length !== expected.length ||
    !timingSafeEqual(given, expected)
  )
    return new Response(null, { status: 401 })
  try {
    return Response.json(await runReminders({ db: adminBackend(), send: sendApplicationEmail }))
  } catch (e) {
    console.error('[reminders] failed', e)
    return new Response(null, { status: 500 })
  }
}
