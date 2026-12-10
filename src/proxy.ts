import { NextResponse, type NextRequest } from 'next/server'
import createMiddleware from 'next-intl/middleware'

import { routing } from './i18n/routing'
import { legacySearchRedirect } from './lib/legacy-search'

const intl = createMiddleware(routing)

export default function proxy(request: NextRequest) {
  const moved = legacySearchRedirect(new URL(request.url))
  return moved ? NextResponse.redirect(moved, 308) : intl(request)
}

export const config = {
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
}
