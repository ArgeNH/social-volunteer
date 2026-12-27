import type { useFormatter } from 'next-intl'

type NumberFormatter = Pick<ReturnType<typeof useFormatter>, 'number'>

/** Formats confirmed hours with the active locale's number format (up to 2 decimals, none for integers). */
export function formatHours(hours: number, format: NumberFormatter): string {
  return format.number(hours, { maximumFractionDigits: 2 })
}
