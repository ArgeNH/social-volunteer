import { describe, expect, test } from 'vitest'

import { isAuthorizedJobRequest } from './job-auth'

function makeRequest(header?: string): Request {
  const headers = new Headers()
  if (header !== undefined) headers.set('x-job-secret', header)
  return new Request('https://example.org/api/jobs/test', { method: 'POST', headers })
}

describe('isAuthorizedJobRequest', () => {
  test('accepts matching x-job-secret', () => {
    expect(isAuthorizedJobRequest(makeRequest('super-secret'), 'super-secret')).toBe(true)
  })

  test('rejects when configured secret is empty', () => {
    expect(isAuthorizedJobRequest(makeRequest(''), '')).toBe(false)
    expect(isAuthorizedJobRequest(makeRequest('anything'), '')).toBe(false)
  })

  test('rejects missing header', () => {
    expect(isAuthorizedJobRequest(makeRequest(), 'super-secret')).toBe(false)
  })

  test('rejects wrong secret of same or different length', () => {
    expect(isAuthorizedJobRequest(makeRequest('super-secreX'), 'super-secret')).toBe(false)
    expect(isAuthorizedJobRequest(makeRequest('short'), 'super-secret')).toBe(false)
  })
})
