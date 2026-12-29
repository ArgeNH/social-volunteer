'use client'

import type { ReactNode } from 'react'

import { Link } from '@/i18n/navigation'

/** Returns to the entry before this one when it is the page of `href`, with its filters and scroll. */
export function BackLink({
  href,
  className,
  children,
}: {
  href: string
  className: string
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        // Browsers without the Navigation API follow the link.
        if (!('navigation' in window)) return
        const { currentEntry } = window.navigation
        const before = window.navigation.entries()[(currentEntry?.index ?? 0) - 1]
        if (!before?.url || new URL(before.url).pathname !== e.currentTarget.pathname) return
        e.preventDefault()
        window.history.back()
      }}
    >
      {children}
    </Link>
  )
}
