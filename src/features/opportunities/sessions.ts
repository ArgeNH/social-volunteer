import type { Locale } from '@/i18n/routing'

export interface SessionInput {
  startsAt: string
  endsAt: string
  spots: number
}
export type Schedule =
  | { type: 'one_off'; date: string; start: string; end: string; spots: number }
  | { type: 'recurring'; weekdays: number[]; start: string; end: string; spots: number }

const DAY = 86_400_000
const HORIZON_DAYS = 56
// shortcut: fixed UTC-5 offset (Colombia has no DST), switch to a tz library if the app ever leaves Bogotá.
const toUtc = (date: string, time: string) => new Date(`${date}T${time}:00-05:00`).toISOString()
const ymd = (ms: number) => new Date(ms - 5 * 3_600_000).toISOString().slice(0, 10)

export function buildSessions(schedule: Schedule, now: Date): SessionInput[] {
  const { start, end, spots } = schedule
  if (end <= start) throw new RangeError('end must be after start')
  const make = (date: string): SessionInput => ({
    startsAt: toUtc(date, start),
    endsAt: toUtc(date, end),
    spots,
  })

  if (schedule.type === 'one_off') {
    const s = make(schedule.date)
    return Date.parse(s.startsAt) > now.getTime() ? [s] : []
  }
  const out: SessionInput[] = []
  for (let i = 1; i <= HORIZON_DAYS; i++) {
    const date = ymd(now.getTime() + i * DAY)
    if (schedule.weekdays.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) out.push(make(date))
  }
  return out
}

export function recurrenceText(schedule: Schedule, locale: Locale): string {
  const fmt = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
  const name = (d: number, i: number) => {
    const n = fmt.format(new Date(Date.UTC(2024, 0, 7 + d))) // 2024-01-07 is a Sunday
    const plural = n.endsWith('s') ? n : n + 's' // es: lunes..viernes are already plural
    return i === 0 ? plural.charAt(0).toUpperCase() + plural.slice(1) : plural
  }
  const days =
    schedule.type === 'recurring'
      ? schedule.weekdays.map(name).join(locale === 'es' ? ' y ' : ' and ')
      : schedule.date
  const t = (h: string) => h.replace(/^0/, '')
  return `${days}, ${t(schedule.start)}–${t(schedule.end)}`
}
