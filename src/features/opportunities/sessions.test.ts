import { describe, expect, it } from 'vitest'

import {
  buildSessions,
  diffSessions,
  recurrenceText,
  scheduleFrom,
  type Schedule,
} from './sessions'

const now = new Date('2026-12-24T12:00:00-05:00') // a Thursday

describe('buildSessions', () => {
  it('one_off 2026-12-27 09:00-12:00', () => {
    const s: Schedule = {
      type: 'one_off',
      date: '2026-12-27',
      start: '09:00',
      end: '12:00',
      spots: 5,
    }
    expect(buildSessions(s, now)).toEqual([
      { startsAt: '2026-12-27T14:00:00.000Z', endsAt: '2026-12-27T17:00:00.000Z', spots: 5 },
    ])
  })

  it('recurring saturdays from a Thursday', () => {
    const s: Schedule = { type: 'recurring', weekdays: [6], start: '09:00', end: '12:00', spots: 3 }
    const r = buildSessions(s, now)
    expect(r).toHaveLength(8)
    expect(r[0]?.startsAt).toBe('2026-12-26T14:00:00.000Z')
  })

  it('recurring two weekdays', () => {
    const s: Schedule = {
      type: 'recurring',
      weekdays: [6, 0],
      start: '09:00',
      end: '12:00',
      spots: 3,
    }
    const r = buildSessions(s, now)
    expect(r).toHaveLength(16)
    expect(r.map((x) => x.startsAt)).toEqual([...r.map((x) => x.startsAt)].sort())
  })

  it('end before start throws', () => {
    const s: Schedule = {
      type: 'one_off',
      date: '2026-12-27',
      start: '12:00',
      end: '09:00',
      spots: 1,
    }
    expect(() => buildSessions(s, now)).toThrow(RangeError)
  })
})

describe('recurrenceText', () => {
  const s: Schedule = { type: 'recurring', weekdays: [6], start: '09:00', end: '12:00', spots: 3 }
  it('saturdays in es and en', () => {
    expect(recurrenceText(s, 'es')).toBe('Sábados, 9:00–12:00')
    expect(recurrenceText(s, 'en')).toBe('Saturdays, 9:00–12:00')
  })
  it('keeps weekdays that are already plural and joins several', () => {
    const r = (weekdays: number[]): Schedule => ({
      type: 'recurring',
      weekdays,
      start: '09:00',
      end: '12:00',
      spots: 3,
    })
    expect(recurrenceText(r([1]), 'es')).toBe('Lunes, 9:00–12:00')
    expect(recurrenceText(r([3]), 'es')).toBe('Miércoles, 9:00–12:00')
    expect(recurrenceText(r([6, 0]), 'es')).toBe('Sábados y domingos, 9:00–12:00')
  })
})

describe('diffSessions', () => {
  it('keeps matching sessions, inserts new ones and removes the rest', () => {
    const existing = [
      // The backend answers "+00:00", buildSessions "Z": same instant.
      { id: 'keep', starts_at: '2026-12-26T14:00:00+00:00', applied: 0, approved: 0 },
      { id: 'gone', starts_at: '2026-12-27T14:00:00+00:00', applied: 0, approved: 0 },
    ]
    const next = [
      { startsAt: '2026-12-26T14:00:00.000Z', endsAt: '2026-12-26T17:00:00.000Z', spots: 8 },
      { startsAt: '2027-01-02T14:00:00.000Z', endsAt: '2027-01-02T17:00:00.000Z', spots: 8 },
    ]
    expect(diffSessions(existing, next)).toEqual({
      update: [{ id: 'keep', spots: 8, endsAt: '2026-12-26T17:00:00.000Z' }],
      insert: [next[1]],
      remove: ['gone'],
    })
  })
})

describe('diffSessions with applications', () => {
  const next = [
    { startsAt: '2026-12-26T14:00:00.000Z', endsAt: '2026-12-26T18:00:00.000Z', spots: 2 },
  ]
  it('never removes a session that has applications', () => {
    const existing = [
      { id: 'taken', starts_at: '2026-12-27T14:00:00+00:00', applied: 1, approved: 0 },
    ]
    expect(diffSessions(existing, next).remove).toEqual([])
  })
  it('keeps its end time and never sets spots below the approved count', () => {
    const existing = [
      { id: 'taken', starts_at: '2026-12-26T14:00:00+00:00', applied: 4, approved: 3 },
    ]
    expect(diffSessions(existing, next)).toEqual({
      update: [{ id: 'taken', spots: 3 }],
      insert: [],
      remove: [],
    })
  })
})

describe('scheduleFrom', () => {
  it('rebuilds the schedule that made the sessions', () => {
    const s: Schedule = {
      type: 'recurring',
      weekdays: [6, 0],
      start: '09:00',
      end: '12:30',
      spots: 4,
    }
    const rows = buildSessions(s, now).map((x) => ({
      starts_at: x.startsAt,
      ends_at: x.endsAt,
      spots_total: x.spots,
    }))
    expect(scheduleFrom('recurring', rows)).toEqual({ ...s, weekdays: [6, 0] })
    expect(scheduleFrom('one_off', rows.slice(0, 1))).toEqual({
      type: 'one_off',
      date: '2026-12-26',
      start: '09:00',
      end: '12:30',
      spots: 4,
    })
    expect(scheduleFrom('one_off', [])).toBeNull()
  })
})
