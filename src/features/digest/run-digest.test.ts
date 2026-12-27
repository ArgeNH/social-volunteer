import { beforeEach, describe, expect, test, vi } from 'vitest'

import { runDigest } from './run-digest'
import { unsubscribeFromDigest } from './unsubscribe'
import { createUnsubscribeToken, verifyUnsubscribeToken } from './unsubscribe-token'

import { POST } from '@/app/api/jobs/digest/route'
import type { BackendClient } from '@/lib/backend/browser'
import type { EmailMessage } from '@/lib/email'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/backend/admin', () => ({ adminBackend: vi.fn() }))

const SECRET = 'digest-job-secret'

interface SubscriberRow {
  user_id: string
  email: string
  display_name: string | null
  locale: string
  favorite_causes: string[]
  home_lat: number | null
  home_lng: number | null
}

interface OppRow {
  id: string
  title: string
  cause: string
  org_name: string
  is_remote: boolean
  city: string | null
  distance_km: number | null
  next_session_at: string
  source_url: string | null
}

function makeOpp(n: number): OppRow {
  const s = String(n)
  return {
    id: `opp-${s}`,
    title: `Voluntariado ${s}`,
    cause: 'environment',
    org_name: `Org ${s}`,
    is_remote: n % 2 === 0,
    city: n % 2 === 0 ? null : 'Bogotá',
    distance_km: n % 2 === 0 ? null : n * 1.5,
    next_session_at: `2026-12-2${String(Math.min(n, 9))}T15:00:00Z`,
    source_url: null,
  }
}

function makeFakeDb(opts: {
  subscribers: SubscriberRow[]
  oppsByUser: Record<string, OppRow[]>
  insertError?: { code: string; message?: string } | null
}) {
  const inserted: { user_id: string; week_key: string }[] = []
  const deleted: { user_id: string; week_key: string }[] = []
  const rpcCalls: { fn: string; args: Record<string, unknown> }[] = []

  const db = {
    rpc: (fn: string, args: Record<string, unknown>) => {
      rpcCalls.push({ fn, args })
      if (fn === 'due_digest_subscribers') {
        return Promise.resolve({ data: opts.subscribers, error: null })
      }
      if (fn === 'digest_opportunities_for_user') {
        // Match subscriber by home_lat/causes or fallback to first key
        const sub = opts.subscribers.find(
          (s) =>
            s.home_lat === args.p_home_lat &&
            s.home_lng === args.p_home_lng &&
            JSON.stringify(s.favorite_causes) === JSON.stringify(args.p_favorite_causes),
        )
        const data = sub ? (opts.oppsByUser[sub.user_id] ?? []) : []
        return Promise.resolve({ data, error: null })
      }
      return Promise.resolve({ data: [], error: null })
    },
    from: (table: string) => {
      if (table === 'digest_log') {
        return {
          insert: (row: { user_id: string; week_key: string }) => {
            if (opts.insertError) return Promise.resolve({ error: opts.insertError })
            inserted.push(row)
            return Promise.resolve({ error: null })
          },
          delete: () => ({
            eq: (_col1: string, userId: string) => ({
              eq: (_col2: string, weekKey: string) => {
                deleted.push({ user_id: userId, week_key: weekKey })
                return Promise.resolve({ error: null })
              },
            }),
          }),
        }
      }
      throw new Error(`Unexpected table ${table}`)
    },
  } as unknown as BackendClient

  return { db, inserted, deleted, rpcCalls }
}

describe('runDigest', () => {
  test('never sends an empty email and never inserts into digest_log when 0 matches', async () => {
    const { db, inserted } = makeFakeDb({
      subscribers: [
        {
          user_id: 'u-empty',
          email: 'empty@cerca.test',
          display_name: 'Ana',
          locale: 'es',
          favorite_causes: ['animals'],
          home_lat: null,
          home_lng: null,
        },
      ],
      oppsByUser: { 'u-empty': [] },
    })
    const send = vi.fn(() => Promise.resolve())

    const out = await runDigest({
      db,
      send,
      jobSecret: SECRET,
      now: new Date('2026-12-21T12:00:00-05:00'),
      siteUrl: 'https://una-mano.example',
    })

    expect(out).toEqual({ weekKey: '2026-W52', sent: 0, skipped: 1, failed: 0 })
    expect(send).not.toHaveBeenCalled()
    expect(inserted).toEqual([])
  })

  test('caps email at 5 opportunities, inserts digest_log, and includes valid HMAC unsubscribe link', async () => {
    const { db, inserted } = makeFakeDb({
      subscribers: [
        {
          user_id: 'u-full',
          email: 'full@cerca.test',
          display_name: 'Carlos',
          locale: 'en',
          favorite_causes: [],
          home_lat: 4.65,
          home_lng: -74.08,
        },
      ],
      oppsByUser: {
        'u-full': [
          makeOpp(1),
          makeOpp(2),
          makeOpp(3),
          makeOpp(4),
          makeOpp(5),
          makeOpp(6),
          makeOpp(7),
        ],
      },
    })
    const sentMessages: EmailMessage[] = []
    const send = vi.fn((msg: EmailMessage) => {
      sentMessages.push(msg)
      return Promise.resolve()
    })

    const out = await runDigest({
      db,
      send,
      jobSecret: SECRET,
      now: new Date('2026-12-21T12:00:00-05:00'),
      siteUrl: 'https://una-mano.example',
    })

    expect(out).toEqual({ weekKey: '2026-W52', sent: 1, skipped: 0, failed: 0 })
    expect(inserted).toEqual([{ user_id: 'u-full', week_key: '2026-W52' }])
    expect(sentMessages).toHaveLength(1)
    const [msg] = sentMessages
    expect(msg).toBeDefined()
    if (!msg) return
    expect(msg.to).toBe('full@cerca.test')
    expect(msg.text).toContain('Voluntariado 1')
    expect(msg.text).toContain('Voluntariado 5')
    expect(msg.text).not.toContain('Voluntariado 6')

    const match = /https:\/\/una-mano\.example\/en\/baja-resumen\?token=([^\s]+)/.exec(msg.text)
    expect(match).not.toBeNull()
    const token = decodeURIComponent(match?.[1] ?? '')
    expect(verifyUnsubscribeToken(token, SECRET)).toBe('u-full')
    expect(msg.headers).toEqual({
      'List-Unsubscribe': `<https://una-mano.example/api/digest/unsubscribe?token=${token}&locale=en>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    })
  })

  test('skips without sending when digest_log reports a duplicate (concurrent run)', async () => {
    const { db } = makeFakeDb({
      subscribers: [
        {
          user_id: 'u-dup',
          email: 'dup@cerca.test',
          display_name: 'Luz',
          locale: 'es',
          favorite_causes: [],
          home_lat: null,
          home_lng: null,
        },
      ],
      oppsByUser: { 'u-dup': [makeOpp(1)] },
      insertError: { code: '23505', message: 'duplicate key value' },
    })
    const send = vi.fn(() => Promise.resolve())

    const out = await runDigest({
      db,
      send,
      jobSecret: SECRET,
      now: new Date('2026-12-21T12:00:00-05:00'),
      siteUrl: 'https://una-mano.example',
    })

    expect(out).toEqual({ weekKey: '2026-W52', sent: 0, skipped: 1, failed: 0 })
    expect(send).not.toHaveBeenCalled()
  })

  test('removes digest_log row and counts failed when send throws', async () => {
    const { db, inserted, deleted } = makeFakeDb({
      subscribers: [
        {
          user_id: 'u-fail',
          email: 'fail@cerca.test',
          display_name: 'Sol',
          locale: 'es',
          favorite_causes: [],
          home_lat: null,
          home_lng: null,
        },
      ],
      oppsByUser: { 'u-fail': [makeOpp(1)] },
    })
    const send = vi.fn(() => Promise.reject(new Error('SMTP down')))

    const out = await runDigest({
      db,
      send,
      jobSecret: SECRET,
      now: new Date('2026-12-21T12:00:00-05:00'),
      siteUrl: 'https://una-mano.example',
    })

    expect(out).toEqual({ weekKey: '2026-W52', sent: 0, skipped: 0, failed: 1 })
    expect(inserted).toEqual([{ user_id: 'u-fail', week_key: '2026-W52' }])
    expect(deleted).toEqual([{ user_id: 'u-fail', week_key: '2026-W52' }])
  })
})

describe('unsubscribeFromDigest', () => {
  test('updates digest_opt_in = false for a valid token', async () => {
    const updates: { patch: Record<string, unknown>; userId: string }[] = []
    const db = {
      from: () => ({
        update: (patch: Record<string, unknown>) => ({
          eq: (_col: string, userId: string) => {
            updates.push({ patch, userId })
            return Promise.resolve({ error: null })
          },
        }),
      }),
    } as unknown as BackendClient

    const token = createUnsubscribeToken('user-abc', SECRET)
    const res = await unsubscribeFromDigest(token, { db, secret: SECRET })
    expect(res).toEqual({ ok: true })
    expect(updates).toEqual([{ patch: { digest_opt_in: false }, userId: 'user-abc' }])
  })

  test('rejects an invalid or tampered token without touching the database', async () => {
    const from = vi.fn()
    const db = { from } as unknown as BackendClient

    expect(await unsubscribeFromDigest('tampered.token', { db, secret: SECRET })).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect(await unsubscribeFromDigest(undefined, { db, secret: SECRET })).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect(from).not.toHaveBeenCalled()
  })
})

describe('POST /api/jobs/digest', () => {
  beforeEach(() => vi.unstubAllEnvs())

  test('rejects missing, empty, or wrong x-job-secret with 401', async () => {
    vi.stubEnv('JOB_SECRET', 'right-secret')
    const call = (h?: string) =>
      POST(
        new Request('http://x/api/jobs/digest', {
          method: 'POST',
          ...(h !== undefined ? { headers: { 'x-job-secret': h } } : {}),
        }),
      )
    expect((await call()).status).toBe(401)
    expect((await call('wrong')).status).toBe(401)
    expect((await call('wrong-secret')).status).toBe(401)
    vi.stubEnv('JOB_SECRET', '')
    expect((await call('')).status).toBe(401)
  })
})
