'use client'

/**
 * Runs while the browser parses the page, before the first paint. Not on client navigations: there
 * it is plain text, so React does not warn. From Next's guide "Preventing flash before hydration".
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
