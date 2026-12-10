'use client'

import { createClient } from '@aws-amplifygen3/backend-client-js'

import { publicEnv } from '@/lib/env'

export type BackendClient = ReturnType<typeof createClient>

let client: BackendClient | undefined

/** Browser-only client. `locale` is used only on the first call (auth emails and errors). */
export function backend(locale: 'es' | 'en' = 'es'): BackendClient {
  client ??= createClient(
    publicEnv.AMPLIFY_BACKEND_URL,
    publicEnv.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    {
      // 'cookie' lets server code read a token-mode session (deployed backend on another host).
      auth: { sessionStore: 'cookie', locale },
    },
  )
  return client
}
