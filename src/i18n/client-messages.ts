import type { AbstractIntlMessages } from 'next-intl'

/** Top-level translation namespaces consumed by `'use client'` components. */
export const CLIENT_MESSAGE_NAMESPACES = [
  'admin',
  'applications',
  'apply',
  'auth',
  'causes',
  'certificate',
  'claims',
  'digestUnsubscribe',
  'errorPage',
  'favorites',
  'header',
  'hours',
  'landing',
  'localeSwitcher',
  'opportunity',
  'opportunityForm',
  'organization',
  'profile',
  'reports',
  'reviews',
  'search',
] as const

export type ClientMessageNamespace = (typeof CLIENT_MESSAGE_NAMESPACES)[number]

/** Keep only the namespaces client components read, leaving server-only copy out of the HTML payload. */
export function pickClientMessages(messages: AbstractIntlMessages): AbstractIntlMessages {
  const subset: AbstractIntlMessages = {}
  for (const ns of CLIENT_MESSAGE_NAMESPACES) {
    if (Object.hasOwn(messages, ns)) {
      const value = messages[ns]
      if (value !== undefined) subset[ns] = value
    }
  }
  return subset
}
