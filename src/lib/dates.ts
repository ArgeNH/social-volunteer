// Colombia keeps UTC-5 all year, so Bogotá wall time is UTC minus 5 hours.
const bogota = (iso: string) => new Date(Date.parse(iso) - 5 * 3_600_000)

/** Today's date in Bogotá, YYYY-MM-DD. */
export const todayInBogota = (now: Date) => bogota(now.toISOString()).toISOString().slice(0, 10)

/** Starts at 00:00 in Bogotá: where only the start is known (search results), the day matters, not the hour. */
export function startsAtMidnight(startsAt: string): boolean {
  const s = bogota(startsAt)
  return s.getUTCHours() === 0 && s.getUTCMinutes() === 0
}

/** A session that covers whole days (00:00 to 23:59 in Bogotá): show its dates, not its hours. */
export function isAllDay(startsAt: string, endsAt: string): boolean {
  const e = bogota(endsAt)
  return startsAtMidnight(startsAt) && e.getUTCHours() === 23 && e.getUTCMinutes() === 59
}
