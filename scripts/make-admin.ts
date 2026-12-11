import { createServerAdmin, defaultChainCredentialsProvider } from '@aws-amplifygen3/auth-js/server'
import { createClient } from '@aws-amplifygen3/backend-client-js'

import type { Database } from '../src/lib/backend/types'

// Usage: AMPLIFY_BACKEND_URL=... [AWS_PROFILE=volunteer AWS_REGION=us-east-2] pnpm make-admin <email>
async function main(): Promise<void> {
  const email = process.argv[2]?.toLowerCase()
  const url = process.env.AMPLIFY_BACKEND_URL
  if (!email || !url) throw new Error('usage: AMPLIFY_BACKEND_URL=... pnpm make-admin <email>')

  // The Data API does not expose auth."user", so the id comes from the auth admin API.
  const { data, error } = await createServerAdmin({ baseUrl: `${url}/auth` }).listUsers({
    search: { field: 'email', value: email },
  })
  if (error) throw new Error(error.message)
  const user = data.users.find((u) => u.email?.toLowerCase() === email)
  if (!user) throw new Error(`no user with email ${email}`)

  const db = createClient<Database>(url, {
    awsCredentialsProvider: defaultChainCredentialsProvider('make-admin'),
  })
  const res = await db
    .from('profiles')
    .update({ is_admin: true })
    .eq('user_id', user.id)
    .select('user_id')
  if (res.error) throw new Error(res.error.message)
  if (res.data.length !== 1) {
    console.error('entra una vez a la app y vuelve a correrlo')
    process.exit(1)
  }
  console.log('ok')
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
