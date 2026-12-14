import { describe, expect, it } from 'vitest'

import { buildGoogleCalendarUrl, buildIcsContent } from './calendar'

describe('calendar helpers', () => {
  it('builds a Google Calendar URL with UTC dates and metadata', () => {
    const url = buildGoogleCalendarUrl({
      title: 'Siembra en los Cerros',
      startsAt: '2026-12-20T13:00:00.000Z',
      endsAt: '2026-12-20T16:00:00.000Z',
      description: 'Fundación Verde — Una Mano',
      location: 'Chapinero, Bogotá',
    })
    const parsed = new URL(url)
    expect(parsed.origin).toBe('https://calendar.google.com')
    expect(parsed.searchParams.get('text')).toBe('Siembra en los Cerros')
    expect(parsed.searchParams.get('dates')).toBe('20261220T130000Z/20261220T160000Z')
    expect(parsed.searchParams.get('location')).toBe('Chapinero, Bogotá')
  })

  it('defaults end time to +2h and escapes ICS special characters', () => {
    const ics = buildIcsContent(
      {
        title: 'Jornada, huerta; comunitaria',
        startsAt: '2026-12-20T13:00:00.000Z',
      },
      'app-123',
    )
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('DTSTART:20261220T130000Z')
    expect(ics).toContain('DTEND:20261220T150000Z')
    expect(ics).toContain('SUMMARY:Jornada\\, huerta\\; comunitaria')
    expect(ics).toContain('END:VCALENDAR')
  })
})
