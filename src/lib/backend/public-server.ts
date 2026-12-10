import 'server-only'

import { createClient } from '@aws-amplifygen3/backend-client-js'

import type { BackendClient } from './browser'
import type { Database } from './types'

import type { Locale } from '@/i18n/routing'
import { publicEnv } from '@/lib/env'

/** Anonymous client for public reads during SSR: no session, so RLS shows only public rows. */
export function publicBackend(locale: Locale): BackendClient {
  return createClient<Database>(
    publicEnv.AMPLIFY_BACKEND_URL,
    publicEnv.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    { auth: { sessionStore: 'memory', locale } },
  )
}
