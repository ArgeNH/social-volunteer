import { expect, test } from 'vitest'
import { ZodError } from 'zod'

import { parsePublicEnv } from './env'

test('returns both values when valid', () => {
  expect(
    parsePublicEnv({
      AMPLIFY_BACKEND_URL: 'https://x.example',
      AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.abc',
    }),
  ).toEqual({
    AMPLIFY_BACKEND_URL: 'https://x.example',
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.abc',
    LOCATION_API_KEY: '',
  })
})

test('throws naming AMPLIFY_BACKEND_URL when missing', () => {
  expect(() => parsePublicEnv({ AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.abc' })).toThrow(ZodError)
  expect(() => parsePublicEnv({ AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.abc' })).toThrow(
    /AMPLIFY_BACKEND_URL/,
  )
})

test('throws on a non-URL', () => {
  expect(() =>
    parsePublicEnv({ AMPLIFY_BACKEND_URL: 'not-a-url', AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'k' }),
  ).toThrow(ZodError)
})

test('parsePublicEnv accepts an empty LOCATION_API_KEY and keeps a given one', () => {
  const base = { AMPLIFY_BACKEND_URL: 'https://x.example', AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'k' }
  expect(parsePublicEnv({ ...base, LOCATION_API_KEY: '' }).LOCATION_API_KEY).toBe('')
  expect(parsePublicEnv({ ...base, LOCATION_API_KEY: 'v1.public.abc' }).LOCATION_API_KEY).toBe(
    'v1.public.abc',
  )
})
