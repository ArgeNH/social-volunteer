import { expect, test } from 'vitest'

import { syncSession } from './sync-session'

import type { BackendClient } from '@/lib/backend/browser'

function fake(user: { id: string; name?: string } | null) {
  const upserts: unknown[] = []
  const client = {
    auth: { getSession: () => Promise.resolve({ data: { session: user ? { user } : null } }) },
    from: () => ({
      upsert: (row: unknown) => {
        upserts.push(row)
        return Promise.resolve({ error: null })
      },
    }),
  } as unknown as BackendClient
  return { client, upserts }
}

test('a signed-in session (e.g. back from Google) gets its profile', async () => {
  const { client, upserts } = fake({ id: 'g1', name: 'Gina' })
  const state = await syncSession(client, 'en')
  expect(state).toEqual({ status: 'signedIn', user: { id: 'g1', name: 'Gina' } })
  expect(upserts).toHaveLength(1)
  expect(upserts[0]).toMatchObject({ user_id: 'g1', display_name: 'Gina', locale: 'en' })
})

test('signed out creates nothing', async () => {
  const { client, upserts } = fake(null)
  expect(await syncSession(client, 'es')).toEqual({ status: 'signedOut', user: null })
  expect(upserts).toEqual([])
})
