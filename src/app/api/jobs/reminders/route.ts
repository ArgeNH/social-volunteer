import { runHoursReminders, runReminders } from '@/features/applications/reminders'
import { adminBackend } from '@/lib/backend/admin'
import { retryFailedEmails, sendApplicationEmail } from '@/lib/email'
import { isAuthorizedJobRequest } from '@/lib/job-auth'

export const dynamic = 'force-dynamic'

/** Each group runs even if another one fails or stalls; what already went out is never sent again. */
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
  const [retries, reminders, hours] = await Promise.all([
    group('retries', () => retryFailedEmails({ db: adminBackend() })),
    group('reminders', () => runReminders({ db: adminBackend(), send: sendApplicationEmail })),
    group('hours', () => runHoursReminders({ db: adminBackend() })),
  ])
  const results = { retries, reminders, hours }
  return Response.json(results, { status: Object.values(results).includes('error') ? 500 : 200 })
}
