import { createTranslator } from 'next-intl'

import en from '../../messages/en.json'
import es from '../../messages/es.json'

import { automaticReason } from '@/features/claims/schema'
import type { Locale } from '@/i18n/routing'
import type { Enums } from '@/lib/backend/types'
import { BRAND } from '@/lib/brand'
import type { Cause } from '@/lib/causes'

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

interface EmailLayoutOptions {
  locale: Locale
  subject: string
  headerBg: string
  headerFg: string
  dotColor: string
  headerBorder?: boolean
  badgeBg: string
  badgeFg: string
  badgeLabel: string
  bodyHtml: string
  ctaUrl: string
  ctaLabel: string
  ctaBg?: string
  afterCtaHtml?: string
  footerHtml: string
  footerPadding?: string
}

function wrapEmailHtml(opts: EmailLayoutOptions): string {
  const safeCtaUrl = escapeHtml(opts.ctaUrl)
  const ctaBg = opts.ctaBg ?? '#1e2a78'
  const footerPadding = opts.footerPadding ?? '14px 28px'
  const headerBorder = opts.headerBorder ? 'border-bottom:2px solid #141833;' : ''

  return `<!doctype html>
<html lang="${opts.locale}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(opts.subject)}</title>
  </head>
  <body style="margin:0;padding:24px 12px;background-color:#f7f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141833;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:2px solid #141833;border-radius:20px;overflow:hidden;">
            <tr>
              <td style="background-color:${opts.headerBg};padding:22px 28px;color:${opts.headerFg};${headerBorder}">
                <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;">
                  ${escapeHtml(BRAND)}<span style="color:${opts.dotColor};">.</span>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <span style="display:inline-block;background-color:${opts.badgeBg};color:${opts.badgeFg};font-size:12px;font-weight:700;padding:4px 12px;border-radius:9999px;margin-bottom:14px;">
                  ${escapeHtml(opts.badgeLabel)}
                </span>
                ${opts.bodyHtml}
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="border-radius:9999px;background-color:${ctaBg};border:2px solid #141833;">
                      <a href="${safeCtaUrl}" style="display:inline-block;padding:12px 24px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">
                        ${escapeHtml(opts.ctaLabel)}
                      </a>
                    </td>
                  </tr>
                </table>
                ${opts.afterCtaHtml ?? ''}
              </td>
            </tr>
            <tr>
              <td style="background-color:#f7f7fb;padding:${footerPadding};border-top:1px solid #e2e4f0;font-size:12px;line-height:1.6;color:#4b5079;">
                ${opts.footerHtml}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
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

  const html = wrapEmailHtml({
    locale,
    subject,
    headerBg: isReminder ? '#ffd21f' : '#1e2a78',
    headerFg: isReminder ? '#141833' : '#ffffff',
    dotColor: isReminder ? '#1e2a78' : '#ffd21f',
    headerBorder: isReminder,
    badgeBg: badge.bg,
    badgeFg: badge.fg,
    badgeLabel: t(`badge.${kind}`),
    bodyHtml: `<p style="margin:0 0 18px;font-size:16px;line-height:1.6;color:#141833;">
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
                </table>`,
    ctaUrl: vars.url,
    ctaLabel: t(`cta.${kind}`),
    afterCtaHtml: `<p style="margin:18px 0 0;font-size:12px;color:#4b5079;">
                  ${escapeHtml(t('link'))}: <a href="${safeUrl}" style="color:#3346c9;word-break:break-all;">${safeUrl}</a>
                </p>`,
    footerHtml: escapeHtml(t('footer')),
  })

  return {
    subject,
    text: `${body}\n\n${t('link')}: ${vars.url}`,
    html,
  }
}

export type ChangeKind = 'cancelled' | 'moved'

export interface ChangeEmailVars {
  volunteerName: string
  opportunityTitle: string
  orgName: string
  /** Hidden by moderation: the organization did not cancel it. */
  byModeration: boolean
  /** The person's dates; the previous ones only when they were moved. */
  dates: {
    startsAt: string
    endsAt: string
    previousStartsAt: string
    previousEndsAt: string
  }[]
  url: string
}

/** The organization (or moderation) cancelled someone's dates, or moved them to others. */
export function renderChangeEmail(
  kind: ChangeKind,
  locale: Locale,
  vars: ChangeEmailVars,
): { subject: string; text: string; html: string } {
  const t = createTranslator({ locale, messages: messages[locale], namespace: 'email' })
  const format = new Intl.DateTimeFormat(locale, {
    timeZone: 'America/Bogota',
    dateStyle: 'long',
    timeStyle: 'short',
  })
  // With the end time: it can be the only thing that changed.
  const range = (from: string, to: string) => format.formatRange(new Date(from), new Date(to))
  const subject = t(`${kind}.subject`, { title: vars.opportunityTitle })
  const body = t(vars.byModeration ? 'cancelled.moderation' : `${kind}.body`, {
    name: vars.volunteerName,
    org: vars.orgName,
    title: vars.opportunityTitle,
    count: vars.dates.length,
  })
  const dates = vars.dates.map((d) =>
    kind === 'moved'
      ? [
          t('moved.before', { date: range(d.previousStartsAt, d.previousEndsAt) }),
          t('moved.now', { date: range(d.startsAt, d.endsAt) }),
        ]
      : [range(d.startsAt, d.endsAt)],
  )
  const hint = t(`${kind}.hint`)
  const badge = BADGE_STYLE[kind === 'moved' ? 'reminder' : 'rejected']
  const cta = t('cta.approved')
  const paragraph = (p: string) =>
    `<p style="margin:0 0 18px;font-size:16px;line-height:1.6;color:#141833;">${escapeHtml(p)}</p>`

  const html = wrapEmailHtml({
    locale,
    subject,
    headerBg: '#1e2a78',
    headerFg: '#ffffff',
    dotColor: '#ffd21f',
    badgeBg: badge.bg,
    badgeFg: badge.fg,
    badgeLabel: t(`badge.${kind}`),
    bodyHtml: `${paragraph(body)}
                <ul style="margin:0 0 18px;padding-left:20px;font-size:15px;line-height:1.6;color:#141833;">
                  ${dates.map((d) => `<li>${d.map(escapeHtml).join('<br />')}</li>`).join('\n')}
                </ul>
                ${paragraph(hint)}`,
    ctaUrl: vars.url,
    ctaLabel: cta,
    footerHtml: escapeHtml(t('footer')),
  })
  const list = dates.map((d) => `- ${d.join('\n  ')}`).join('\n')
  return { subject, text: [body, list, hint, `${cta}: ${vars.url}`].join('\n\n'), html }
}

export type ClaimDecision = 'approved' | 'rejected'

export interface ClaimEmailVars {
  claimKind: Enums<'claim_kind'>
  orgName: string
  /** Why it was rejected; null when approved. */
  reason: string | null
  url: string
}

export function renderClaimEmail(
  decision: ClaimDecision,
  locale: Locale,
  vars: ClaimEmailVars,
): { subject: string; text: string; html: string } {
  const t = createTranslator({ locale, messages: messages[locale], namespace: 'email' })
  const tClaims = createTranslator({ locale, messages: messages[locale], namespace: 'claims' })
  const copy = vars.claimKind === 'remove' ? 'removal' : 'claim'
  const automatic = automaticReason(vars.reason)
  const subject = t(`${copy}.${decision}.subject`, { org: vars.orgName })
  const reason =
    vars.reason &&
    tClaims('reason', {
      reason: automatic ? tClaims(automatic) : vars.reason,
    })
  return renderNotice({
    locale,
    subject,
    badge: BADGE_STYLE[decision],
    badgeLabel: tClaims(`status.${decision}`),
    paragraphs: [t(`${copy}.${decision}.body`, { org: vars.orgName }), ...(reason ? [reason] : [])],
    cta: t(`${copy}.${decision}.cta`),
    url: vars.url,
    footer: t('footer'),
  })
}

export interface OrganizationEmailVars {
  orgName: string
  /** Why it was rejected; null when verified. */
  reason: string | null
  url: string
}

/** The decision on a registered organization, for its administrator. */
export function renderOrganizationEmail(
  decision: ClaimDecision,
  locale: Locale,
  vars: OrganizationEmailVars,
): { subject: string; text: string; html: string } {
  const t = createTranslator({ locale, messages: messages[locale], namespace: 'email' })
  return renderNotice({
    locale,
    subject: t(`organization.${decision}.subject`, { org: vars.orgName }),
    badge: BADGE_STYLE[decision],
    badgeLabel: t(`organization.${decision}.badge`),
    paragraphs: [
      t(`organization.${decision}.body`, { org: vars.orgName }),
      ...(vars.reason ? [t('organization.reason', { reason: vars.reason })] : []),
    ],
    cta: t('organization.cta'),
    url: vars.url,
    footer: t('footer'),
  })
}

export type ReviewTopic = 'organization' | Enums<'claim_kind'> | Enums<'report_target'>

/** Something awaits an admin's decision. Who reported stays out of it. */
export function renderReviewRequestEmail(
  topic: ReviewTopic,
  locale: Locale,
  vars: { name: string; url: string },
): { subject: string; text: string; html: string } {
  const t = createTranslator({ locale, messages: messages[locale], namespace: 'email' })
  return renderNotice({
    locale,
    subject: t(`toReview.${topic}.subject`, { name: vars.name }),
    badge: BADGE_STYLE.received,
    badgeLabel: t('toReview.badge'),
    paragraphs: [t(`toReview.${topic}.body`, { name: vars.name })],
    cta: t('toReview.cta'),
    url: vars.url,
    footer: t('footer'),
  })
}

/** An email of plain paragraphs and one button. */
function renderNotice(opts: {
  locale: Locale
  subject: string
  badge: { bg: string; fg: string }
  badgeLabel: string
  paragraphs: string[]
  cta: string
  url: string
  footer: string
}): { subject: string; text: string; html: string } {
  const { locale, subject, badge, badgeLabel, paragraphs, cta, url, footer } = opts
  const html = wrapEmailHtml({
    locale,
    subject,
    headerBg: '#1e2a78',
    headerFg: '#ffffff',
    dotColor: '#ffd21f',
    badgeBg: badge.bg,
    badgeFg: badge.fg,
    badgeLabel,
    bodyHtml: paragraphs
      .map(
        (p) =>
          `<p style="margin:0 0 18px;font-size:16px;line-height:1.6;color:#141833;white-space:pre-line;">${escapeHtml(p)}</p>`,
      )
      .join('\n'),
    ctaUrl: url,
    ctaLabel: cta,
    footerHtml: escapeHtml(footer),
  })
  return { subject, text: [...paragraphs, `${cta}: ${url}`].join('\n\n'), html }
}

export interface DigestOpportunityItem {
  title: string
  orgName: string
  cause: Cause
  nextSessionAt: string
  isRemote: boolean
  city: string | null
  distanceKm: number | null
  url: string
  isPublicCall: boolean
}

export interface DigestEmailVars {
  volunteerName?: string | null
  items: readonly DigestOpportunityItem[]
  exploreUrl: string
  unsubscribeUrl: string
}

export function renderDigestEmail(
  locale: Locale,
  vars: DigestEmailVars,
): { subject: string; text: string; html: string } {
  const t = createTranslator({ locale, messages: messages[locale], namespace: 'email' })
  const tCauses = createTranslator({ locale, messages: messages[locale], namespace: 'causes' })
  const dateFmt = new Intl.DateTimeFormat(locale, {
    timeZone: 'America/Bogota',
    dateStyle: 'long',
    timeStyle: 'short',
  })
  const kmFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })

  const trimmedName = vars.volunteerName?.trim()
  const name = trimmedName && trimmedName.length > 0 ? trimmedName : t('fallbackName')
  const subject = t('digest.subject')
  const greetingPlain = t('digest.greeting', { name })
  const greetingHtml = t('digest.greeting', { name: escapeHtml(name) })
  const safeUnsubscribeUrl = escapeHtml(vars.unsubscribeUrl)

  const formatLocation = (item: DigestOpportunityItem): string => {
    if (item.isRemote) return t('digest.remote')
    const parts: string[] = []
    if (item.city) parts.push(item.city)
    if (item.distanceKm !== null && Number.isFinite(item.distanceKm)) {
      parts.push(t('digest.distanceKm', { km: kmFmt.format(item.distanceKm) }))
    }
    return parts.join(' · ')
  }

  const textItems = vars.items.map((item) => {
    const date = dateFmt.format(new Date(item.nextSessionAt))
    const causeLabel = tCauses(item.cause)
    const location = formatLocation(item)
    const meta = [causeLabel, date, location].filter(Boolean).join(' · ')
    const callTag = item.isPublicCall ? ` [${t('digest.publicCall')}]` : ''
    return `- ${item.title}${callTag}\n  ${item.orgName}\n  ${meta}\n  ${item.url}`
  })

  const htmlItems = vars.items
    .map((item) => {
      const date = dateFmt.format(new Date(item.nextSessionAt))
      const causeLabel = tCauses(item.cause)
      const location = formatLocation(item)
      const safeUrl = escapeHtml(item.url)
      const callBadge = item.isPublicCall
        ? `<span style="display:inline-block;background-color:#fff6d6;color:#141833;font-size:11px;font-weight:700;padding:2px 8px;border-radius:9999px;margin-left:6px;">${escapeHtml(t('digest.publicCall'))}</span>`
        : ''
      return `<tr>
        <td style="padding:0 0 12px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f7f7fb;border:1px solid #d7daf0;border-radius:14px;">
            <tr>
              <td style="padding:14px 16px;font-size:14px;line-height:1.5;color:#141833;">
                <div style="margin-bottom:4px;">
                  <a href="${safeUrl}" style="font-size:16px;font-weight:700;color:#1e2a78;text-decoration:none;">${escapeHtml(item.title)}</a>${callBadge}
                </div>
                <div style="color:#4b5079;margin-bottom:4px;">${escapeHtml(item.orgName)}</div>
                <div style="font-size:13px;color:#141833;">
                  ${escapeHtml(causeLabel)} · ${escapeHtml(date)}${location ? ` · ${escapeHtml(location)}` : ''}
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    })
    .join('\n')

  const html = wrapEmailHtml({
    locale,
    subject,
    headerBg: '#1e2a78',
    headerFg: '#ffffff',
    dotColor: '#ffd21f',
    badgeBg: '#fff6d6',
    badgeFg: '#141833',
    badgeLabel: t('digest.badge'),
    bodyHtml: `<p style="margin:0 0 18px;font-size:16px;line-height:1.6;color:#141833;">
                  ${greetingHtml}
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:16px;">
                  ${htmlItems}
                </table>`,
    ctaUrl: vars.exploreUrl,
    ctaLabel: t('digest.cta'),
    footerPadding: '16px 28px',
    footerHtml: `<div>${escapeHtml(t('footer'))}</div>
                <div style="margin-top:6px;">
                  ${escapeHtml(t('digest.unsubscribeHint'))}
                  <a href="${safeUnsubscribeUrl}" style="color:#3346c9;">${escapeHtml(t('digest.unsubscribe'))}</a>
                </div>`,
  })

  const text = [
    greetingPlain,
    '',
    ...textItems,
    '',
    `${t('digest.cta')}: ${vars.exploreUrl}`,
    '',
    `${t('digest.unsubscribe')}: ${vars.unsubscribeUrl}`,
  ].join('\n')

  return { subject, text, html }
}
