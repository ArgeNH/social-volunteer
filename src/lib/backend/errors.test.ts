import { expect, test } from 'vitest'

import { isDuplicateError } from './errors'

test('recognizes Postgres 23505 and Data API WRITE_CONFLICT as duplicate errors', () => {
  expect(isDuplicateError({ code: '23505' })).toBe(true)
  expect(isDuplicateError({ code: 'WRITE_CONFLICT' })).toBe(true)
})

test('returns false for other codes and missing values', () => {
  expect(isDuplicateError({ code: '42501' })).toBe(false)
  expect(isDuplicateError({ code: null })).toBe(false)
  expect(isDuplicateError({})).toBe(false)
  expect(isDuplicateError(null)).toBe(false)
  expect(isDuplicateError(undefined)).toBe(false)
})
