export interface CalendarEvent {
  title: string
  startsAt: string
  endsAt?: string
  description?: string
  location?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

function toUtcStamp(iso: string): string {
  const d = new Date(iso)
  return (
    String(d.getUTCFullYear()) +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z'
  )
}

function resolveEnd(startsAt: string, endsAt?: string): string {
  if (endsAt) return endsAt
  const d = new Date(startsAt)
  return new Date(d.getTime() + 2 * 60 * 60 * 1000).toISOString()
}

export function buildGoogleCalendarUrl(event: CalendarEvent): string {
  const start = toUtcStamp(event.startsAt)
  const end = toUtcStamp(resolveEnd(event.startsAt, event.endsAt))
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${start}/${end}`,
  })
  if (event.description) params.set('details', event.description)
  if (event.location) params.set('location', event.location)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

function escapeIcs(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

export function buildIcsContent(event: CalendarEvent, uid: string): string {
  const start = toUtcStamp(event.startsAt)
  const end = toUtcStamp(resolveEnd(event.startsAt, event.endsAt))
  const stamp = toUtcStamp(new Date().toISOString())
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Una Mano//Volunteer Platform//ES',
    'BEGIN:VEVENT',
    `UID:${escapeIcs(uid)}@unamano`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcs(event.title)}`,
  ]
  if (event.description) lines.push(`DESCRIPTION:${escapeIcs(event.description)}`)
  if (event.location) lines.push(`LOCATION:${escapeIcs(event.location)}`)
  lines.push('END:VEVENT', 'END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

export function downloadIcs(event: CalendarEvent, uid: string): void {
  const blob = new Blob([buildIcsContent(event, uid)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${
    event.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'voluntariado'
  }.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
