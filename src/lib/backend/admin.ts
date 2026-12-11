import 'server-only'

import { createClient } from '@aws-amplifygen3/backend-client-js'
import { defaultChainCredentialsProvider } from '@aws-amplifygen3/auth-js/server'

import type { BackendClient } from './browser'
import type { Database } from './types'

import { publicEnv } from '@/lib/env'

let client: BackendClient | undefined

/** service_role client (bypasses RLS): server code only, never with user-controlled filters. */
export function adminBackend(): BackendClient {
  client ??= createClient<Database>(publicEnv.AMPLIFY_BACKEND_URL, {
    awsCredentialsProvider: defaultChainCredentialsProvider('adminBackend'),
  })
  return client
}
