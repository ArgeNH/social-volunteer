import 'server-only'

import { createClient } from '@aws-amplifygen3/backend-client-js'
import { createServerAuth } from '@aws-amplifygen3/auth-js/server'
import { cookies } from 'next/headers'

import type { BackendClient } from './browser'
import type { Database } from './types'

import { publicEnv } from '@/lib/env'
import type { Locale } from '@/i18n/routing'

export interface ServerUser {
  id: string
  email: string | undefined
  name: string | undefined
}

export async function getServerUser(): Promise<ServerUser | null> {
  const store = await cookies() // first: opts into dynamic rendering before env is read
  const auth = createServerAuth({
    baseUrl: `${publicEnv.AMPLIFY_BACKEND_URL}/auth`,
    publishableKey: publicEnv.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    cookies: store,
  })
  const { data } = await auth.getUser()
  const user = data.user
  if (!user) return null
  return { id: user.id, email: user.email ?? undefined, name: user.name ?? undefined }
}

/** Client acting as the signed-in user (RLS applies), or null without a session. */
export async function userBackend(locale: Locale): Promise<BackendClient | null> {
  const store = await cookies() // first: opts into dynamic rendering before env is read
  const auth = createServerAuth({
    baseUrl: `${publicEnv.AMPLIFY_BACKEND_URL}/auth`,
    publishableKey: publicEnv.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    cookies: store,
  })
  const { data } = await auth.getSession()
  const token = data.session?.access_token
  if (!token) return null
  return createClient<Database>(
    publicEnv.AMPLIFY_BACKEND_URL,
    publicEnv.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    {
      webTokenProvider: () => token,
      auth: { locale },
    },
  )
}
