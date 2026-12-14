import type { Enums } from '@/lib/backend/types'

/** Actions allowed on a volunteer's application row: never calendar or cancel once the session started. */
export function applicationRowActions(row: {
  status: Enums<'application_status'>
  isPast: boolean
}): { calendar: boolean; cancel: boolean } {
  if (row.isPast) return { calendar: false, cancel: false }
  return {
    calendar: row.status === 'approved',
    cancel: row.status === 'pending' || row.status === 'approved',
  }
}
