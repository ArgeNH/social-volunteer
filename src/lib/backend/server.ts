import 'server-only'

import { createServerAuth } from '@aws-amplifygen3/auth-js/server'
import { cookies } from 'next/headers'

import { publicEnv } from '@/lib/env'

export interface ServerUser {
  id: string
  email: string | undefined
  name: string | undefined
}

export async function getServerUser(): Promise<ServerUser | null> {
  const auth = createServerAuth({
    baseUrl: `${publicEnv.AMPLIFY_BACKEND_URL}/auth`,
    publishableKey: publicEnv.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    cookies: await cookies(),
  })
  const { data } = await auth.getUser()
  const user = data.user
  if (!user) return null
  return { id: user.id, email: user.email ?? undefined, name: user.name ?? undefined }
}
