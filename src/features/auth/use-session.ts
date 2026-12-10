'use client'

import { useLocale } from 'next-intl'
import { useEffect, useState } from 'react'

import { syncSession } from './sync-session'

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
    void syncSession(backend(locale), locale)
      .catch((): SessionState => ({ status: 'signedOut', user: null }))
      .then((next) => {
        if (active) setState(next)
      })
    return () => {
      active = false
    }
  }, [locale])
  return state
}
