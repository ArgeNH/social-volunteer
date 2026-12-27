import type { Enums } from '@/lib/backend/types'

/** Contrast-safe pill classes for organization status across the pink band and light card surfaces. */
export function orgStatusPillClass(
  status: Enums<'org_status'> | undefined,
  surface: 'band' | 'card',
): string {
  if (status === 'verified') return 'bg-green text-white'
  if (status === 'rejected') return 'bg-danger text-background'
  return surface === 'card' ? 'bg-soft text-foreground' : 'bg-white text-plum'
}
