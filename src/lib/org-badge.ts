import type { Tables } from '@/lib/backend/types'

export type OrgBadgeInput = Pick<Tables<'organizations'>, 'status' | 'owner_user_id' | 'is_sample'>

/**
 * The trust badge of an organization. `status` alone only controls what is public: transcribed
 * and sample organizations are also `verified` there, without anyone approved to represent them.
 */
export function orgBadge(org: OrgBadgeInput): 'verified' | 'unclaimed' | null {
  if (org.is_sample) return null
  if (org.owner_user_id === null) return 'unclaimed'
  return org.status === 'verified' ? 'verified' : null
}
