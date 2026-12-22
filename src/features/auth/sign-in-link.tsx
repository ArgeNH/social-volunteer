'use client'

import { useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'

import { signInHref } from './next-path'

import { Link, usePathname } from '@/i18n/navigation'

/** Sends a visitor to sign in and back to this page, filters included. */
export function SignInLink({ className, children }: { className: string; children: ReactNode }) {
  const pathname = usePathname()
  const search = useSearchParams().toString()
  return (
    <Link href={signInHref(search ? `${pathname}?${search}` : pathname)} className={className}>
      {children}
    </Link>
  )
}
