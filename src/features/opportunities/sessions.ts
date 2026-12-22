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
  // From today: editing on the day of a date must not look like that date was removed.
  for (let i = 0; i <= HORIZON_DAYS; i++) {
    const date = ymd(now.getTime() + i * DAY)
    if (schedule.weekdays.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) out.push(make(date))
  }
  return out.filter((s) => Date.parse(s.startsAt) > now.getTime())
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

/**
 * How to move a future session set to `next` without touching past sessions (the caller passes
 * only future ones). Sessions are matched by start instant. One with any application (`applied`)
 * cannot be edited or deleted: when its time changes or it is no longer in `next`, it goes in
 * `replace` with the closest new date and how many people (`active`) are waiting for it. Spots
 * never drop below `approved`: the database rejects that anyway.
 */
export function diffSessions(
  existing: {
    id: string
    starts_at: string
    ends_at: string
    applied: number
    active: number
    approved: number
  }[],
  next: SessionInput[],
): {
  update: { id: string; spots: number; endsAt?: string }[]
  insert: SessionInput[]
  remove: string[]
  replace: { id: string; startsAt: string; endsAt: string; active: number; to: SessionInput }[]
} {
  // Timestamps come back as "+00:00" and buildSessions writes "Z": compare instants.
  const left = new Set(existing)
  const update: { id: string; spots: number; endsAt?: string }[] = []
  const insert: SessionInput[] = []
  for (const s of next) {
    const e = [...left].find(
      (x) =>
        Date.parse(x.starts_at) === Date.parse(s.startsAt) &&
        (x.applied === 0 || Date.parse(x.ends_at) === Date.parse(s.endsAt)),
    )
    if (e === undefined) insert.push(s)
    else {
      update.push(
        e.applied > 0
          ? { id: e.id, spots: Math.max(s.spots, e.approved) }
          : { id: e.id, spots: s.spots, endsAt: s.endsAt },
      )
      left.delete(e)
    }
  }
  const rest = [...left]
  const distance = (e: { starts_at: string }, s: SessionInput) =>
    Math.abs(Date.parse(s.startsAt) - Date.parse(e.starts_at))
  return {
    update,
    insert,
    remove: rest.filter((e) => e.applied === 0).map((e) => e.id),
    replace: rest
      .filter((e) => e.applied > 0)
      .map((e) => ({
        id: e.id,
        startsAt: e.starts_at,
        endsAt: e.ends_at,
        active: e.active,
        to: next.reduce((a, b) => (distance(e, b) < distance(e, a) ? b : a)),
      })),
  }
}

/** The schedule behind a set of future sessions, to prefill the edit form; null without sessions. */
export function scheduleFrom(
  type: Schedule['type'],
  sessions: { starts_at: string; ends_at: string; spots_total: number }[],
): Schedule | null {
  const first = sessions[0]
  if (!first) return null
  const local = (iso: string) => new Date(Date.parse(iso) - 5 * 3_600_000).toISOString()
  const base = {
    start: local(first.starts_at).slice(11, 16),
    end: local(first.ends_at).slice(11, 16),
    spots: first.spots_total,
  }
  if (type === 'one_off') return { type, date: local(first.starts_at).slice(0, 10), ...base }
  const weekdays = [...new Set(sessions.map((s) => new Date(local(s.starts_at)).getUTCDay()))]
  return { type, weekdays, ...base }
}
