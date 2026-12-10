'use client'

import { FavoriteButton, useFavoriteIds } from './favorite-button'

import { useSession } from '@/features/auth/use-session'

/** Favorite toggle for the server-rendered opportunity page. */
export function OpportunityFavorite({ opportunityId }: { opportunityId: string }) {
  const { status } = useSession()
  const ids = useFavoriteIds(status)
  if (status === 'loading' || (status === 'signedIn' && !ids)) return null
  return (
    <FavoriteButton
      opportunityId={opportunityId}
      initial={ids?.has(opportunityId) ?? false}
      signedIn={status === 'signedIn'}
    />
  )
}
