import type { Enums } from '@/lib/backend/types'

/** Contrast-safe pill classes for organization status across a page's band and its cards. */
export function orgStatusPillClass(
  status: Enums<'org_status'> | undefined,
  surface: 'band' | 'card',
): string {
  if (status === 'verified') return 'bg-forest text-white'
  if (status === 'rejected') return 'bg-danger text-background'
  return surface === 'card' ? 'bg-soft text-foreground' : 'bg-card text-foreground'
}
