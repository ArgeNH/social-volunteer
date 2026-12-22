'use client'

import { LOCALE_HEADER } from '@aws-amplifygen3/auth-js'
import { createClient } from '@aws-amplifygen3/backend-client-js'

import type { Database } from './types'

import { publicEnv } from '@/lib/env'

export type BackendClient = ReturnType<typeof createClient<Database>>

let client: BackendClient | undefined
let language: 'es' | 'en' = 'es'

/** Browser-only client. Auth emails and errors use the `locale` of the latest call. */
export function backend(locale: 'es' | 'en' = 'es'): BackendClient {
  language = locale
  client ??= createClient<Database>(
    publicEnv.AMPLIFY_BACKEND_URL,
    publicEnv.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    {
      // 'cookie' lets server code read a token-mode session (deployed backend on another host).
      auth: { sessionStore: 'cookie', locale },
      global: {
        // The client keeps the language it was created with; the page can switch without a reload.
        fetch: (input, init) => {
          const headers = new Headers(init?.headers)
          // Only auth calls carry it.
          if (!headers.has(LOCALE_HEADER)) return fetch(input, init)
          headers.set(LOCALE_HEADER, language)
          return fetch(input, { ...init, headers })
        },
      },
    },
  )
  return client
}
