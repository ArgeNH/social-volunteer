import { expect, test } from 'vitest'

import { clientIp } from './client-ip'

test('takes the address CloudFront appended, not the ones the client sent', () => {
  expect(clientIp(new Headers({ 'x-forwarded-for': '6.6.6.6, 203.0.113.9' }))).toBe('203.0.113.9')
  expect(clientIp(new Headers({ 'x-forwarded-for': '2001:db8::1' }))).toBe('2001:db8::1')
})

test('no header gives null', () => {
  expect(clientIp(new Headers())).toBeNull()
  expect(clientIp(new Headers({ 'x-forwarded-for': ' , ' }))).toBeNull()
})
