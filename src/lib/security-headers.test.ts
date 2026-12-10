import { expect, test } from 'vitest'

import { securityHeaders } from './security-headers'

const headers = securityHeaders({
  backendUrl: 'https://main-m4vh--cerca-ot22ph.backend.amplify.app',
  locationRegion: 'us-east-2',
})
const get = (key: string) => headers.find((h) => h.key === key)?.value ?? ''
const directive = (name: string) =>
  get('Content-Security-Policy')
    .split(';')
    .map((d) => d.trim())
    .find((d) => d.startsWith(`${name} `)) ?? ''

test('connect-src includes the backend URL and Location', () => {
  expect(directive('connect-src')).toBe(
    "connect-src 'self' https://main-m4vh--cerca-ot22ph.backend.amplify.app https://maps.geo.us-east-2.amazonaws.com",
  )
  expect(directive('img-src')).toContain('https://maps.geo.us-east-2.amazonaws.com')
  expect(directive('worker-src')).toBe("worker-src 'self' blob:")
})

test('sets HSTS, nosniff, referrer policy and frame-ancestors none', () => {
  expect(get('Strict-Transport-Security')).toBe('max-age=63072000; includeSubDomains')
  expect(get('X-Content-Type-Options')).toBe('nosniff')
  expect(get('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
  expect(directive('frame-ancestors')).toBe("frame-ancestors 'none'")
  expect(directive('default-src')).toBe("default-src 'self'")
})

test('an empty backend URL adds nothing but self to connect-src', () => {
  const h = securityHeaders({ backendUrl: '', locationRegion: 'us-east-2' })
  const csp = h.find((x) => x.key === 'Content-Security-Policy')?.value ?? ''
  expect(csp).toContain("connect-src 'self' https://maps.geo.us-east-2.amazonaws.com;")
})

test('dev adds unsafe-eval for Fast Refresh; production does not', () => {
  const csp = (dev: boolean) =>
    securityHeaders({ backendUrl: '', locationRegion: 'us-east-2', dev }).find(
      (x) => x.key === 'Content-Security-Policy',
    )?.value ?? ''
  expect(csp(true)).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval'")
  expect(csp(false)).not.toContain('unsafe-eval')
})
