import { expect, test } from 'vitest'

import { authErrorKey } from './errors'

test('maps backend auth errors to message keys', () => {
  expect(authErrorKey({ code: 'INVALID_EMAIL_OR_PASSWORD' })).toBe('invalidCredentials')
  expect(authErrorKey({ code: 'PASSWORD_TOO_SHORT' })).toBe('passwordTooShort')
  expect(authErrorKey({ code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' })).toBe('userExists')
  expect(authErrorKey({ code: 'EMAIL_NOT_VERIFIED', status: 403 })).toBe('emailNotVerified')
  expect(authErrorKey({ code: 'INVALID_TOKEN', status: 400 })).toBe('invalidLink')
  expect(authErrorKey({ code: 'TOKEN_EXPIRED', status: 400 })).toBe('invalidLink')
  expect(authErrorKey({ status: 0 })).toBe('network')
  expect(authErrorKey({ code: 'WHATEVER' })).toBe('unknown')
  expect(authErrorKey(null)).toBeNull()
})
