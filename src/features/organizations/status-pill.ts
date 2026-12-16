import type { Enums } from '@/lib/backend/types'

/** Contrast-safe pill classes for organization status across indigo bands and light card surfaces. */
export function orgStatusPillClass(
  status: Enums<'org_status'> | undefined,
  surface: 'indigo' | 'card',
): string {
  if (status === 'verified') return 'bg-sun text-ink'
  if (status === 'rejected') return 'bg-danger text-white dark:text-ink'
  return surface === 'card' ? 'bg-soft text-foreground' : 'bg-white/15 text-white'
}
