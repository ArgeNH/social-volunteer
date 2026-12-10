'use client'

import { useLocale } from 'next-intl'
import { useEffect, useState } from 'react'

import { backend } from '@/lib/backend/browser'

export interface SessionState {
  status: 'loading' | 'signedIn' | 'signedOut'
  user: { id: string; email?: string; name?: string } | null
}

export function useSession(): SessionState {
  const locale = useLocale() as 'es' | 'en'
  const [state, setState] = useState<SessionState>({ status: 'loading', user: null })
  useEffect(() => {
    let active = true
    void backend(locale)
      .auth.getSession()
      .then(({ data }) => {
        if (!active) return
        const u = data.session?.user
        setState(
          u
            ? {
                status: 'signedIn',
                user: {
                  id: u.id,
                  ...(u.email ? { email: u.email } : {}),
                  ...(u.name ? { name: u.name } : {}),
                },
              }
            : { status: 'signedOut', user: null },
        )
      })
    return () => {
      active = false
    }
  }, [locale])
  return state
}
