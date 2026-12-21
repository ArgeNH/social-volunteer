'use client'

import { createClient } from '@aws-amplifygen3/backend-client-js'

import type { Database } from './types'

import { publicEnv } from '@/lib/env'

export type BackendClient = ReturnType<typeof createClient<Database>>

let client: BackendClient | undefined

/** Browser-only client. `locale` is used only on the first call (auth emails and errors). */
export function backend(locale: 'es' | 'en' = 'es'): BackendClient {
  client ??= createClient<Database>(
    publicEnv.AMPLIFY_BACKEND_URL,
    publicEnv.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    {
      // 'cookie' lets server code read a token-mode session (deployed backend on another host).
      auth: { sessionStore: 'cookie', locale },
    },
  )
  return client
}

/** Requests a password-reset email in the language on screen. */
export function requestPasswordReset(email: string, locale: 'es' | 'en') {
  // Not `backend()`: it keeps the language of the first page after switching without a reload.
  const oneOff = createClient<Database>(
    publicEnv.AMPLIFY_BACKEND_URL,
    publicEnv.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    { auth: { sessionStore: 'memory', locale } },
  )
  return oneOff.auth.requestPasswordReset({
    email,
    redirectTo: `${window.location.origin}/${locale}/restablecer`,
  })
}
