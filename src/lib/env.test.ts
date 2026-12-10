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
