import { runHoursReminders, runReminders } from '@/features/applications/reminders'
import { adminBackend } from '@/lib/backend/admin'
import { retryFailedEmails, sendApplicationEmail } from '@/lib/email'
import { isAuthorizedJobRequest } from '@/lib/job-auth'

export const dynamic = 'force-dynamic'

/** Each group runs even if another one fails; what already went out is never sent again. */
export async function POST(request: Request): Promise<Response> {
  if (!isAuthorizedJobRequest(request)) return new Response(null, { status: 401 })
  const group = async (name: string, run: () => Promise<{ sent: number; failed: number }>) => {
    try {
      return await run()
    } catch (e) {
      console.error(`[${name}] failed`, e)
      return 'error'
    }
  }
  // The retries go first, so that they don't take what fails in this same run.
  const results = {
    retries: await group('retries', () => retryFailedEmails({ db: adminBackend() })),
    reminders: await group('reminders', () =>
      runReminders({ db: adminBackend(), send: sendApplicationEmail }),
    ),
    hours: await group('hours', () => runHoursReminders({ db: adminBackend() })),
  }
  return Response.json(results, { status: Object.values(results).includes('error') ? 500 : 200 })
}
