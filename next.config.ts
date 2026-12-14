import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

import { securityHeaders } from './src/lib/security-headers'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const nextConfig: NextConfig = {
  // Inlined at build for the browser client; the publishable key is safe to ship (RLS guards data).
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL ?? '',
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
    // Public by design: Amazon Location checks the Referer against the app's domains.
    LOCATION_API_KEY: process.env.LOCATION_API_KEY ?? '',
  },
  headers() {
    const headers = securityHeaders({
      backendUrl: process.env.AMPLIFY_BACKEND_URL ?? '',
      locationRegion: 'us-east-2',
      dev: process.env.NODE_ENV === 'development',
    })
    return Promise.resolve([{ source: '/:path*', headers }])
  },
  experimental: {
    turbopackPluginRuntimeStrategy: 'workerThreads',
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default withNextIntl(nextConfig)
