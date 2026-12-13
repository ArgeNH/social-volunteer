import { createTranslator } from 'next-intl'

import en from '../../messages/en.json'
import es from '../../messages/es.json'

import type { Locale } from '@/i18n/routing'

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
  const body = t(`${kind}.body`, plain)
  return {
    subject: t(`${kind}.subject`, plain),
    text: `${body}\n\n${t('link')}: ${vars.url}`,
    html: `<p>${t(`${kind}.body`, args(escapeHtml))}</p><p><a href="${escapeHtml(vars.url)}">${t('link')}</a></p>`,
  }
}
