import { beforeEach, expect, test } from 'vitest'

import { adminSql, anon, serviceRole } from './helpers'

interface Args {
  p_kind: 'nl_search' | 'import'
  p_key: string
  p_window: 'hour' | 'day'
  p_limit: number
  p_daily_cap?: number
}

async function take(args: Args): Promise<boolean> {
  const { data, error } = await serviceRole().rpc('take_ai_usage', args)
  if (error) throw new Error(`take_ai_usage failed: ${JSON.stringify(error)}`)
  return data
}

const search = (key: string, limit = 2, cap = 100): Args => ({
  p_kind: 'nl_search',
  p_key: key,
  p_window: 'hour',
  p_limit: limit,
  p_daily_cap: cap,
})

// The global daily row is shared by every search, so each test starts from zero.
beforeEach(() => {
  adminSql('delete from public.ai_usage')
})

test('a key gets its hourly limit, then is refused', async () => {
  expect(await take(search('ip-a'))).toBe(true)
  expect(await take(search('ip-a'))).toBe(true)
  expect(await take(search('ip-a'))).toBe(false)
  // Another key still has its own allowance.
  expect(await take(search('ip-b'))).toBe(true)
})

test('the daily cap refuses every key once reached', async () => {
  expect(await take(search('ip-a', 5, 2))).toBe(true)
  expect(await take(search('ip-b', 5, 2))).toBe(true)
  expect(await take(search('ip-c', 5, 2))).toBe(false)
})

test('a request refused by the daily cap does not use the key allowance', async () => {
  expect(await take(search('ip-a', 1, 1))).toBe(true)
  expect(await take(search('ip-b', 1, 1))).toBe(false)
  // ip-b was refused by the cap; with room under the cap it still has its one use.
  expect(await take(search('ip-b', 1, 5))).toBe(true)
})

test('concurrent requests never pass the limit', async () => {
  const results = await Promise.all(Array.from({ length: 8 }, () => take(search('ip-race', 3))))
  expect(results.filter(Boolean)).toHaveLength(3)
})

test('imports are limited per organization per day, with no global cap', async () => {
  const org = (key: string): Args => ({ p_kind: 'import', p_key: key, p_window: 'day', p_limit: 2 })
  expect(await take(org('org-a'))).toBe(true)
  expect(await take(org('org-a'))).toBe(true)
  expect(await take(org('org-a'))).toBe(false)
  expect(await take(org('org-b'))).toBe(true)
})

test('visitors cannot call it or read the counters', async () => {
  const { error } = await anon().rpc('take_ai_usage', search('ip-a'))
  expect(error).not.toBeNull()
  const { data } = await anon().from('ai_usage').select('*')
  expect(data ?? []).toEqual([])
})
