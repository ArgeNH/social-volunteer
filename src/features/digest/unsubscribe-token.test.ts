import { describe, expect, test } from 'vitest'

import { createUnsubscribeToken, verifyUnsubscribeToken } from './unsubscribe-token'

const SECRET = 'test-job-secret-value'

describe('digest unsubscribe HMAC token', () => {
  test('round-trips a user id with the matching secret', () => {
    const token = createUnsubscribeToken('user-123-abc', SECRET)
    expect(verifyUnsubscribeToken(token, SECRET)).toBe('user-123-abc')
  })

  test('rejects a tampered signature or tampered payload', () => {
    const token = createUnsubscribeToken('user-123-abc', SECRET)
    const [payload = '', sig = ''] = token.split('.')
    const flippedSig = (sig.startsWith('A') ? 'B' : 'A') + sig.slice(1)
    expect(verifyUnsubscribeToken(`${payload}.${flippedSig}`, SECRET)).toBeNull()

    const otherPayload = Buffer.from('user-999-xyz', 'utf8').toString('base64url')
    expect(verifyUnsubscribeToken(`${otherPayload}.${sig}`, SECRET)).toBeNull()
  })

  test('rejects a token signed with a different secret or empty secret', () => {
    const token = createUnsubscribeToken('user-123-abc', SECRET)
    expect(verifyUnsubscribeToken(token, 'other-secret')).toBeNull()
    expect(verifyUnsubscribeToken(token, '')).toBeNull()
  })

  test('rejects malformed tokens', () => {
    expect(verifyUnsubscribeToken('', SECRET)).toBeNull()
    expect(verifyUnsubscribeToken('not-a-token', SECRET)).toBeNull()
    expect(verifyUnsubscribeToken('a.b.c', SECRET)).toBeNull()
    expect(verifyUnsubscribeToken('.sig', SECRET)).toBeNull()
    expect(verifyUnsubscribeToken('payload.', SECRET)).toBeNull()
  })

  test('throws when creating a token with empty userId or empty secret', () => {
    expect(() => createUnsubscribeToken('', SECRET)).toThrow()
    expect(() => createUnsubscribeToken('user-1', '')).toThrow()
  })
})
