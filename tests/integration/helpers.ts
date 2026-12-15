import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { createClient } from '@aws-amplifygen3/backend-client-js'

import type { Database } from '@/lib/backend/types'

const local = JSON.parse(readFileSync('amplify.local.json', 'utf8')) as {
  local?: { endpoint?: string }
}
const URL = process.env.AMPLIFY_BACKEND_URL ?? local.local?.endpoint ?? 'http://localhost:3001'
const KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? 'hpk_v1.local'

export type Client = ReturnType<typeof createClient<Database>>

const created: string[] = []

export function anon(): Client {
  return createClient<Database>(URL, KEY)
}

/** service_role client; locally the SDK signs with placeholder credentials. */
export function serviceRole(): Client {
  return createClient<Database>(URL, {
    awsCredentialsProvider: () =>
      Promise.resolve({ accessKeyId: 'local', secretAccessKey: 'local' }),
  })
}

export async function newUser(
  tag: string,
  name = `Test ${tag}`,
): Promise<{ client: Client; id: string; email: string }> {
  const client = anon()
  const email = `rls-${tag}-${randomUUID().slice(0, 8)}@cerca.test`
  const { data, error } = await client.auth.signUp.email({
    email,
    password: `pw-${randomUUID()}`,
    name,
  })
  if (error) throw new Error(`sign-up failed: ${JSON.stringify(error)}`)
  created.push(email)
  const id = data.user?.id
  if (!id) throw new Error('sign-up returned no user')
  return { client, id, email }
}

/** Runs SQL as amplify_admin (bypasses RLS) — test setup only. */
export function adminSql(sql: string): string {
  return execFileSync('aws', ['amplifygen3', 'local', 'db', 'query', sql], { encoding: 'utf8' })
}

export function deleteCreatedUsers(): void {
  for (const email of created.splice(0)) {
    execFileSync(
      'aws',
      ['amplifygen3', 'local', 'backend', 'user', 'delete', '--email', email, '--yes'],
      {
        stdio: 'ignore',
      },
    )
  }
}
