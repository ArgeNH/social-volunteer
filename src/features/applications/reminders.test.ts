import { beforeEach, describe, expect, test, vi } from 'vitest'

import { runReminders } from './reminders'

import { POST } from '@/app/api/jobs/reminders/route'
import type { BackendClient } from '@/lib/backend/browser'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/backend/admin', () => ({ adminBackend: vi.fn() }))

const row = (id: string) => ({
  application_id: id,
  cycle: '2026-01-01T00:00:00+00:00',
  email: `${id}@x.test`,
  locale: 'en',
  opportunity_title: 'T',
  org_name: 'O',
  starts_at: '2026-01-02T10:00:00+00:00',
  opportunity_id: 'opp-1',
  volunteer_name: 'Ana',
})
const db = (rows: ReturnType<typeof row>[]) =>
  ({ rpc: () => Promise.resolve({ data: rows, error: null }) }) as unknown as BackendClient

describe('runReminders', () => {
  test('sends one per due application', async () => {
    const send = vi.fn(() => Promise.resolve('sent' as const))
    const out = await runReminders({ db: db([row('a'), row('b')]), send })
    expect(out).toEqual({ sent: 2, failed: 0 })
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'reminder',
        applicationId: 'a',
        to: 'a@x.test',
        locale: 'en',
        vars: expect.objectContaining({ volunteerName: 'Ana' }) as unknown,
      }),
    )
  })

  test('a second run sends nothing', async () => {
    const send = vi.fn(() => Promise.resolve('duplicate' as const))
    expect(await runReminders({ db: db([row('a')]), send })).toEqual({ sent: 0, failed: 0 })
  })
})

describe('POST /api/jobs/reminders', () => {
  beforeEach(() => vi.unstubAllEnvs())

  test('route rejects a missing or wrong secret with 401', async () => {
    vi.stubEnv('JOB_SECRET', 'right-secret')
    const call = (h?: string) =>
      POST(
        new Request('http://x/api/jobs/reminders', {
          method: 'POST',
          ...(h ? { headers: { 'x-job-secret': h } } : {}),
        }),
      )
    expect((await call()).status).toBe(401)
    expect((await call('wrong')).status).toBe(401)
    expect((await call('wrong-secret!')).status).toBe(401)
    vi.stubEnv('JOB_SECRET', '')
    expect((await call('')).status).toBe(401)
  })
})
