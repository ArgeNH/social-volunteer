import 'server-only'

import nodemailer from 'nodemailer'

import type { BackendClient } from '@/lib/backend/browser'
import { isDuplicateError } from '@/lib/backend/errors'
import type { Locale } from '@/i18n/routing'
import {
  type ChangeEmailVars,
  type ChangeKind,
  type Decision,
  type ClaimEmailVars,
  type EmailKind,
  type EmailVars,
  renderChangeEmail,
  renderClaimEmail,
  renderEmail,
  renderOrganizationEmail,
  renderReviewRequestEmail,
  type OrganizationEmailKind,
  type OrganizationEmailVars,
  type ReviewTopic,
} from '@/lib/email-templates'
import { parseServerEnv } from '@/lib/env'

export type { EmailKind, EmailVars }

export interface EmailMessage {
  to: string
  subject: string
  text: string
  html: string
  headers?: Record<string, string>
}

export async function sendEmail(msg: EmailMessage): Promise<void> {
  const env = parseServerEnv(process.env)
  if (env.EMAIL_TRANSPORT === 'log') {
    console.info(`[email] to=${msg.to} subject=${msg.subject}`) // never the body
    return
  }
  await nodemailer
    .createTransport({
      host: 'email-smtp.us-east-2.amazonaws.com',
      port: 587,
      requireTLS: true,
      // The action waits for this: a stalled server has to end in an error that can be retried.
      connectionTimeout: 5_000,
      greetingTimeout: 5_000,
      socketTimeout: 10_000,
      auth: { user: env.APP_SMTP_USERNAME, pass: env.APP_SMTP_PASSWORD },
    })
    .sendMail({ from: env.EMAIL_FROM, ...msg })
}

export interface SendDeps {
  db?: BackendClient
  send?: (msg: EmailMessage) => Promise<void>
}

/** Sends it and gives what the log has to keep: when it went out, or the error and the email itself. */
async function attempt(
  { to, ...message }: EmailMessage,
  send: (msg: EmailMessage) => Promise<void>,
) {
  try {
    await send({ to, ...message })
    return { sent_at: new Date().toISOString(), message: null }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'send failed', message }
  }
}

/** Sends again, as it was written, what failed in the last day and is still true. */
export async function retryFailedEmails(
  deps: SendDeps = {},
): Promise<{ sent: number; failed: number }> {
  const db = deps.db ?? (await import('@/lib/backend/admin')).adminBackend()
  const { data, error } = await db.rpc('take_failed_emails')
  if (error) throw new Error(error.message)
  const results = await Promise.all(
    data.map(async (r) => {
      const message = r.message as unknown as Omit<EmailMessage, 'to'>
      const patch = await attempt({ to: r.recipient, ...message }, deps.send ?? sendEmail)
      const { error: updateError } = await db.from('email_log').update(patch).eq('id', r.id)
      if (updateError) console.error('[email] log update failed', updateError.message)
      return 'error' in patch
    }),
  )
  const failed = results.filter(Boolean).length
  return { sent: results.length - failed, failed }
}

/** Logs first (the unique key makes a repeat a no-op, unless it failed), then sends. Never throws. */
async function sendLogged(
  log: { kind: EmailKind | ChangeKind | OrganizationEmailKind | 'to_review'; cycle: string } & (
    | { application_id: string }
    | { claim_id: string }
    | { organization_id: string }
    | { report_target_id: string }
    | { opportunity_id: string }
    | { review_id: string }
    | { session_id: string }
  ),
  to: string,
  render: () => Omit<EmailMessage, 'to'>,
  deps: SendDeps,
): Promise<'sent' | 'duplicate' | 'failed'> {
  try {
    const db = deps.db ?? (await import('@/lib/backend/admin')).adminBackend()
    const send = deps.send ?? sendEmail
    const message = render()
    const { error: insertError } = await db.from('email_log').insert({ ...log, recipient: to })
    if (insertError) {
      if (!isDuplicateError(insertError)) throw new Error(insertError.message)
      // A failed one is sent again; clearing its error first keeps two callers from both doing it.
      const { data: retry, error: retryError } = await db
        .from('email_log')
        .update({ error: null, created_at: new Date().toISOString() })
        .match({ ...log, recipient: to })
        .is('sent_at', null)
        .not('error', 'is', null)
        .select('id')
      if (retryError) throw new Error(retryError.message)
      if (retry.length === 0) return 'duplicate'
    }
    const patch = await attempt({ to, ...message }, send)
    const { error: updateError } = await db
      .from('email_log')
      .update(patch)
      .match({ ...log, recipient: to })
    // The email already went out or failed; only its trace is missing.
    if (updateError) console.error('[email] log update failed', updateError.message)
    return 'error' in patch ? 'failed' : 'sent'
  } catch (e) {
    console.error('[email] log failed', e)
    return 'failed'
  }
}

export function sendApplicationEmail(
  input: {
    kind: EmailKind
    applicationId: string
    cycle: string
    to: string
    locale: Locale
    vars: EmailVars
  },
  deps: SendDeps = {},
) {
  const { kind, applicationId, cycle, to, locale, vars } = input
  return sendLogged(
    { kind, application_id: applicationId, cycle },
    to,
    () => renderEmail(kind, locale, vars),
    deps,
  )
}

export function sendChangeEmail(
  input: {
    kind: ChangeKind
    applicationId: string
    cycle: string
    to: string
    locale: Locale
    vars: ChangeEmailVars
  },
  deps: SendDeps = {},
) {
  const { kind, applicationId, cycle, to, locale, vars } = input
  return sendLogged(
    { kind, application_id: applicationId, cycle },
    to,
    () => renderChangeEmail(kind, locale, vars),
    deps,
  )
}

export function sendClaimEmail(
  input: {
    kind: Decision
    claimId: string
    cycle: string
    to: string
    locale: Locale
    vars: ClaimEmailVars
  },
  deps: SendDeps = {},
) {
  const { kind, claimId, cycle, to, locale, vars } = input
  return sendLogged(
    { kind, claim_id: claimId, cycle },
    to,
    () => renderClaimEmail(kind, locale, vars),
    deps,
  )
}

export function sendOrganizationEmail(
  input: {
    kind: OrganizationEmailKind
    subject:
      | { organization_id: string }
      | { opportunity_id: string }
      | { review_id: string }
      | { session_id: string }
    cycle: string
    to: string
    locale: Locale
    vars: OrganizationEmailVars
  },
  deps: SendDeps = {},
) {
  const { kind, subject, cycle, to, locale, vars } = input
  return sendLogged(
    { kind, ...subject, cycle },
    to,
    () => renderOrganizationEmail(kind, locale, vars),
    deps,
  )
}

/** Tells an admin that something awaits their decision. */
export function sendReviewRequestEmail(
  input: {
    subject: { organization_id: string } | { claim_id: string } | { report_target_id: string }
    topic: ReviewTopic
    cycle: string
    to: string
    locale: Locale
    vars: { name: string; url: string }
  },
  deps: SendDeps = {},
) {
  const { subject, topic, cycle, to, locale, vars } = input
  return sendLogged(
    { kind: 'to_review', ...subject, cycle },
    to,
    () => renderReviewRequestEmail(topic, locale, vars),
    deps,
  )
}
