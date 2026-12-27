import { expect, test } from 'vitest'

import { reportErrorResult } from './errors'

test('maps Postgres unique violation (23505) to duplicate', () => {
  expect(reportErrorResult({ code: '23505' })).toBe('duplicate')
})

test('maps Data API write conflict (WRITE_CONFLICT) to duplicate', () => {
  expect(reportErrorResult({ code: 'WRITE_CONFLICT' })).toBe('duplicate')
})

test('maps any other error to error', () => {
  expect(reportErrorResult({ code: '42501' })).toBe('error')
  expect(reportErrorResult({ code: 'XX000' })).toBe('error')
  expect(reportErrorResult({ code: null })).toBe('error')
  expect(reportErrorResult({})).toBe('error')
})
