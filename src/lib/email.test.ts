import { expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { sendApplicationEmail } from './email'

import type { BackendClient } from '@/lib/backend/browser'

interface Row {
  kind: string
  application_id: string
  cycle: string
  sent_at?: string
  error?: string
}

function fakeDb() {
  const rows: Row[] = []
  const db = {
    from: () => ({
      insert: (r: Row) => {
        const dup = rows.some(
          (x) => x.kind === r.kind && x.application_id === r.application_id && x.cycle === r.cycle,
        )
        if (!dup) rows.push({ ...r })
        return Promise.resolve({ error: dup ? { code: 'WRITE_CONFLICT' } : null })
      },
      update: (patch: Partial<Row>) => ({
        eq: () => ({
          eq: () => ({
            eq: (_c3: string, cycle: string) => {
              Object.assign(rows.find((x) => x.cycle === cycle) ?? {}, patch)
              return Promise.resolve({ error: null })
            },
          }),
        }),
      }),
    }),
  } as unknown as BackendClient
  return { db, rows }
}

const vars = {
  opportunityTitle: 'Siembra',
  orgName: 'Verde',
  startsAt: '2026-12-27T15:00:00Z',
  url: 'https://example.org',
}
const input = {
  kind: 'approved' as const,
  applicationId: 'a1',
  cycle: '2026-12-27T15:00:00Z',
  to: 'ana@example.org',
  locale: 'es' as const,
  vars,
}

test('sends once and marks sent', async () => {
  const { db, rows } = fakeDb()
  const send = vi.fn<(m: { to: string }) => Promise<void>>().mockResolvedValue(undefined)
  expect(await sendApplicationEmail(input, { db, send })).toBe('sent')
  expect(send).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[0]?.[0].to).toBe('ana@example.org')
  expect(rows[0]?.sent_at).toBeTruthy()
})

test('second call with same kind, application and cycle returns duplicate and does not send', async () => {
  const { db } = fakeDb()
  const send = vi.fn().mockResolvedValue(undefined)
  await sendApplicationEmail(input, { db, send })
  expect(await sendApplicationEmail(input, { db, send })).toBe('duplicate')
  expect(send).toHaveBeenCalledTimes(1)
})

test('a new cycle sends again', async () => {
  const { db } = fakeDb()
  const send = vi.fn().mockResolvedValue(undefined)
  await sendApplicationEmail(input, { db, send })
  expect(
    await sendApplicationEmail({ ...input, cycle: '2026-12-28T15:00:00Z' }, { db, send }),
  ).toBe('sent')
  expect(send).toHaveBeenCalledTimes(2)
})

test('a SES failure returns failed, records the error and does not throw', async () => {
  const { db, rows } = fakeDb()
  const send = vi.fn().mockRejectedValue(new Error('SES down'))
  expect(await sendApplicationEmail(input, { db, send })).toBe('failed')
  expect(rows[0]?.error).toBe('SES down')
})
