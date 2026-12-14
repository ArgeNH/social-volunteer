import { createTranslator } from 'next-intl'

import en from '../../messages/en.json'
import es from '../../messages/es.json'

import type { Locale } from '@/i18n/routing'
import { BRAND } from '@/lib/brand'

export type EmailKind = 'received' | 'approved' | 'rejected' | 'reminder'

export interface EmailVars {
  opportunityTitle: string
  orgName: string
  startsAt: string
  volunteerName?: string
  url: string
}

const messages = { es, en }

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${String(c.charCodeAt(0))};`)

const BADGE_STYLE: Record<EmailKind, { bg: string; fg: string }> = {
  received: { bg: '#e9ebf7', fg: '#1e2a78' },
  approved: { bg: '#e6f5ec', fg: '#1b7f3b' },
  rejected: { bg: '#fdecea', fg: '#d52b1e' },
  reminder: { bg: '#fff6d6', fg: '#141833' },
}

export function renderEmail(
  kind: EmailKind,
  locale: Locale,
  vars: EmailVars,
): { subject: string; text: string; html: string } {
  const t = createTranslator({ locale, messages: messages[locale], namespace: 'email' })
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: 'America/Bogota',
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(vars.startsAt))
  const args = (esc: (s: string) => string) => ({
    title: esc(vars.opportunityTitle),
    org: esc(vars.orgName),
    name: esc(vars.volunteerName ?? t('fallbackName')),
    date,
  })
  const plain = args((s) => s)
  const escaped = args(escapeHtml)
  const subject = t(`${kind}.subject`, plain)
  const body = t(`${kind}.body`, plain)
  const htmlBody = t(`${kind}.body`, escaped)
  const safeUrl = escapeHtml(vars.url)
  const badge = BADGE_STYLE[kind]
  const isReminder = kind === 'reminder'
  const headerBg = isReminder ? '#ffd21f' : '#1e2a78'
  const headerFg = isReminder ? '#141833' : '#ffffff'
  const dotColor = isReminder ? '#1e2a78' : '#ffd21f'
  const ctaBg = kind === 'approved' || isReminder ? '#1e2a78' : '#1e2a78'

  const html = `<!doctype html>
<html lang="${locale}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:24px 12px;background-color:#f7f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141833;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:2px solid #141833;border-radius:20px;overflow:hidden;">
            <tr>
              <td style="background-color:${headerBg};padding:22px 28px;color:${headerFg};${isReminder ? 'border-bottom:2px solid #141833;' : ''}">
                <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;">
                  ${escapeHtml(BRAND)}<span style="color:${dotColor};">.</span>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <span style="display:inline-block;background-color:${badge.bg};color:${badge.fg};font-size:12px;font-weight:700;padding:4px 12px;border-radius:9999px;margin-bottom:14px;">
                  ${escapeHtml(t(`badge.${kind}`))}
                </span>
                <p style="margin:0 0 18px;font-size:16px;line-height:1.6;color:#141833;">
                  ${htmlBody}
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f7f7fb;border:1px solid #d7daf0;border-radius:14px;margin-bottom:22px;">
                  <tr>
                    <td style="padding:14px 16px;font-size:14px;line-height:1.6;color:#141833;">
                      <div><strong>${escapeHtml(t('details.opportunity'))}:</strong> ${escaped.title}</div>
                      <div><strong>${escapeHtml(t('details.date'))}:</strong> ${escapeHtml(date)}</div>
                      <div><strong>${escapeHtml(t('details.organization'))}:</strong> ${escaped.org}</div>
                    </td>
                  </tr>
                </table>
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="border-radius:9999px;background-color:${ctaBg};border:2px solid #141833;">
                      <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">
                        ${escapeHtml(t(`cta.${kind}`))}
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:18px 0 0;font-size:12px;color:#4b5079;">
                  ${escapeHtml(t('link'))}: <a href="${safeUrl}" style="color:#3346c9;word-break:break-all;">${safeUrl}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#f7f7fb;padding:14px 28px;border-top:1px solid #e2e4f0;font-size:12px;color:#4b5079;">
                ${escapeHtml(t('footer'))}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

  return {
    subject,
    text: `${body}\n\n${t('link')}: ${vars.url}`,
    html,
  }
}
