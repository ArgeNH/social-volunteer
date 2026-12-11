import { timingSafeEqual } from 'node:crypto'

import nodemailer from 'nodemailer'

import { adminBackend } from '@/lib/backend/admin'

// Temporary probe (Task 12 deletes it): checks service_role access and SES SMTP from the deployed app.
export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  const expected = process.env.JOB_SECRET
  const given = request.headers.get('x-job-secret') ?? ''
  const ok =
    expected !== undefined &&
    expected !== '' &&
    given.length === expected.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  if (!ok) return new Response(null, { status: 401 })

  const { count, error } = await adminBackend()
    .from('profiles')
    .select('*', { count: 'exact', head: true })
  if (error)
    return Response.json({ profiles: -1, ses: 'skipped', error: error.message }, { status: 500 })

  let ses = 'ok'
  try {
    await nodemailer
      .createTransport({
        host: 'email-smtp.us-east-2.amazonaws.com',
        port: 587,
        requireTLS: true,
        auth: { user: process.env.APP_SMTP_USERNAME, pass: process.env.APP_SMTP_PASSWORD },
      })
      .sendMail({
        from: 'Una Mano <no-reply@social-volunteer.argenh.dev>',
        to: 'success@simulator.amazonses.com',
        subject: 'ping',
        text: 'ping',
      })
  } catch (e) {
    ses = e instanceof Error ? e.message : 'error'
  }
  return Response.json({ profiles: count ?? 0, ses })
}
