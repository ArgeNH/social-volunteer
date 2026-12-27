import { expect, test } from 'vitest'
import { ZodError } from 'zod'

import { getSiteUrl, parsePublicEnv, parseServerEnv } from './env'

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

test('server env defaults to the log transport and requires SMTP credentials for smtp', () => {
  expect(parseServerEnv({})).toMatchObject({ EMAIL_TRANSPORT: 'log' })
  expect(() => parseServerEnv({ EMAIL_TRANSPORT: 'smtp' })).toThrow(ZodError)
  expect(
    parseServerEnv({ EMAIL_TRANSPORT: 'smtp', APP_SMTP_USERNAME: 'u', APP_SMTP_PASSWORD: 'p' })
      .EMAIL_TRANSPORT,
  ).toBe('smtp')
})

test('SITE_URL defaults to localhost and must be a URL', () => {
  expect(parseServerEnv({}).SITE_URL).toBe('http://localhost:3000')
  expect(parseServerEnv({ SITE_URL: 'https://x.example' }).SITE_URL).toBe('https://x.example')
  expect(() => parseServerEnv({ SITE_URL: 'nope' })).toThrow(ZodError)
})

test('getSiteUrl normalizes trailing slashes and ignores unrelated server env vars', () => {
  expect(getSiteUrl({})).toBe('http://localhost:3000')
  expect(getSiteUrl({ SITE_URL: 'https://cerca.example///' })).toBe('https://cerca.example')
  expect(getSiteUrl({ SITE_URL: 'https://cerca.example/', EMAIL_TRANSPORT: 'smtp' })).toBe(
    'https://cerca.example',
  )
  expect(() => getSiteUrl({ SITE_URL: 'not-a-url' })).toThrow(ZodError)
})

test('natural-language search limits default to 20 per IP an hour and 500 a day', () => {
  expect(parseServerEnv({})).toMatchObject({
    NL_SEARCH_LIMIT_PER_IP_HOUR: 20,
    NL_SEARCH_LIMIT_PER_DAY: 500,
  })
  expect(
    parseServerEnv({ NL_SEARCH_LIMIT_PER_IP_HOUR: '3', NL_SEARCH_LIMIT_PER_DAY: '0' }),
  ).toMatchObject({
    NL_SEARCH_LIMIT_PER_IP_HOUR: 3,
    NL_SEARCH_LIMIT_PER_DAY: 0,
  })
  expect(() => parseServerEnv({ NL_SEARCH_LIMIT_PER_DAY: 'many' })).toThrow(ZodError)
  expect(parseServerEnv({}).BEDROCK_MODEL_ID).toBeUndefined()
})

test('imports are limited to 20 per organization a day by default', () => {
  expect(parseServerEnv({}).IMPORT_LIMIT_PER_ORG_DAY).toBe(20)
  expect(parseServerEnv({ IMPORT_LIMIT_PER_ORG_DAY: '5' }).IMPORT_LIMIT_PER_ORG_DAY).toBe(5)
  expect(() => parseServerEnv({ IMPORT_LIMIT_PER_ORG_DAY: 'x' })).toThrow(ZodError)
})
