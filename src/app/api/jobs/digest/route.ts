import { runDigest } from '@/features/digest/run-digest'
import { adminBackend } from '@/lib/backend/admin'
import { sendEmail } from '@/lib/email'
import { isAuthorizedJobRequest } from '@/lib/job-auth'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.JOB_SECRET ?? ''
  if (!isAuthorizedJobRequest(request, secret)) return new Response(null, { status: 401 })

  try {
    return Response.json(
      await runDigest({ db: adminBackend(), send: sendEmail, jobSecret: secret }),
    )
  } catch (e) {
    console.error('[digest] failed', e)
    return new Response(null, { status: 500 })
  }
}
