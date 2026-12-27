import { runReminders } from '@/features/applications/reminders'
import { adminBackend } from '@/lib/backend/admin'
import { sendApplicationEmail } from '@/lib/email'
import { isAuthorizedJobRequest } from '@/lib/job-auth'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  if (!isAuthorizedJobRequest(request)) return new Response(null, { status: 401 })
  try {
    return Response.json(await runReminders({ db: adminBackend(), send: sendApplicationEmail }))
  } catch (e) {
    console.error('[reminders] failed', e)
    return new Response(null, { status: 500 })
  }
}
