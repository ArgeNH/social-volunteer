import { isDuplicateError } from '@/lib/backend/errors'

export type ApplyErrorKey =
  'login' | 'adult_required' | 'no_spots' | 'closed' | 'already' | 'unknown'

export type CancelErrorKey = 'session_started' | 'cancel'

// Messages raised by apply_to_session / decide_application (P0001), checked as substrings
// because the gateway may wrap them.
const BY_MESSAGE: [string, ApplyErrorKey][] = [
  ['not_authenticated', 'login'],
  ['adult_required', 'adult_required'],
  ['no_spots', 'no_spots'],
  ['session_not_open', 'closed'],
  // A member applying to their own organization: nothing they can fix from this page.
  ['own_organization', 'closed'],
  ['already_applied', 'already'],
]

export function applyErrorKey(e: { code?: string; message?: string }): ApplyErrorKey {
  const message = e.message ?? ''
  const hit = BY_MESSAGE.find(([m]) => message.includes(m))
  if (hit) return hit[1]
  if (isDuplicateError(e)) return 'already'
  return 'unknown'
}

export function cancelErrorKey(e: { code?: string; message?: string }): CancelErrorKey {
  if ((e.message ?? '').includes('session_started')) return 'session_started'
  return 'cancel'
}
