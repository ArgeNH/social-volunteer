export interface Header {
  key: string
  value: string
}

/** Security headers for every route. The CSP lets the browser reach only the backend and Location. */
export function securityHeaders(opts: {
  backendUrl: string
  locationRegion: 'us-east-2'
  dev?: boolean
}): Header[] {
  const maps = `https://maps.geo.${opts.locationRegion}.amazonaws.com`
  const connect = ["'self'", opts.backendUrl, maps].filter(Boolean).join(' ')
  const csp = [
    "default-src 'self'",
    // shortcut: Next's inline bootstrap scripts need 'unsafe-inline' without nonces; move to nonces if XSS risk grows.
    `script-src 'self' 'unsafe-inline'${opts.dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${maps}`,
    `connect-src ${connect}`,
    "worker-src 'self' blob:",
    "font-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
  return [
    { key: 'Content-Security-Policy', value: csp },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    // Location's API key checks the Referer, so cross-origin requests must still send the origin.
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  ]
}
