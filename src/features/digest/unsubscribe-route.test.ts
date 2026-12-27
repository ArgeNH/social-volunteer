import { beforeEach, expect, test, vi } from 'vitest'

import { createUnsubscribeToken } from './unsubscribe-token'

import { GET, POST } from '@/app/api/digest/unsubscribe/route'
import { adminBackend } from '@/lib/backend/admin'
import type { BackendClient } from '@/lib/backend/browser'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/backend/admin', () => ({ adminBackend: vi.fn() }))

const SECRET = 'digest-job-secret'
const updates: { patch: Record<string, unknown>; userId: string }[] = []
let dbError: { message: string } | null

beforeEach(() => {
  vi.stubEnv('JOB_SECRET', SECRET)
  updates.length = 0
  dbError = null
  vi.mocked(adminBackend).mockReturnValue({
    from: () => ({
      update: (patch: Record<string, unknown>) => ({
        eq: (_col: string, userId: string) => {
          updates.push({ patch, userId })
          return Promise.resolve({ error: dbError })
        },
      }),
    }),
  } as unknown as BackendClient)
})

const url = (query: string) => `https://una-mano.example/api/digest/unsubscribe${query}`
// What a mail client sends (RFC 8058): no cookies and this exact body.
const oneClick = (query: string) =>
  POST(
    new Request(url(query), {
      method: 'POST',
      body: new URLSearchParams({ 'List-Unsubscribe': 'One-Click' }),
    }),
  )

test('one-click POST turns off the weekly digest of the token owner', async () => {
  const res = await oneClick(`?token=${createUnsubscribeToken('user-abc', SECRET)}&locale=es`)
  expect(res.status).toBe(200)
  expect(updates).toEqual([{ patch: { digest_opt_in: false }, userId: 'user-abc' }])
})

test('one-click POST rejects a missing or tampered token without writing', async () => {
  expect((await oneClick('')).status).toBe(400)
  expect((await oneClick('?token=tampered.token')).status).toBe(400)
  expect(updates).toEqual([])
})

test('one-click POST answers 500 when the database fails', async () => {
  dbError = { message: 'down' }
  const res = await oneClick(`?token=${createUnsubscribeToken('user-abc', SECRET)}`)
  expect(res.status).toBe(500)
})

test('GET only sends the person to the confirmation page', () => {
  const token = createUnsubscribeToken('user-abc', SECRET)
  const location = (query: string) => {
    const res = GET(new Request(url(query)))
    expect(res.status).toBe(307)
    return res.headers.get('location')
  }
  expect(location(`?token=${token}&locale=en`)).toBe(`/en/baja-resumen?token=${token}`)
  // An unknown language never becomes part of the path.
  expect(location(`?token=${token}&locale=//evil.example`)).toBe(`/es/baja-resumen?token=${token}`)
  expect(updates).toEqual([])
})
