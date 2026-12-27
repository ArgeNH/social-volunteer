import { expect, test } from 'vitest'

import { clientIp } from './client-ip'

test('takes the visitor address CloudFront sets, without the port', () => {
  expect(clientIp(new Headers({ 'cloudfront-viewer-address': '203.0.113.9:8407' }))).toBe(
    '203.0.113.9',
  )
})

test('IPv6 comes without brackets; only the port after the last colon is dropped', () => {
  expect(clientIp(new Headers({ 'cloudfront-viewer-address': '2001:db8::1:46532' }))).toBe(
    '2001:db8::1',
  )
})

test('no header or an empty one gives null', () => {
  expect(clientIp(new Headers())).toBeNull()
  expect(clientIp(new Headers({ 'cloudfront-viewer-address': '' }))).toBeNull()
})

test('a forged X-Forwarded-For is ignored', () => {
  const real = '198.51.100.7:8417'
  expect(
    clientIp(new Headers({ 'cloudfront-viewer-address': real, 'x-forwarded-for': '1.2.3.4' })),
  ).toBe('198.51.100.7')
  expect(clientIp(new Headers({ 'x-forwarded-for': '1.2.3.4, 54.208.234.9' }))).toBeNull()
})
