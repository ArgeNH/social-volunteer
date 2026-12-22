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

  it('keeps the date of today while it has not started', () => {
    const thursdays = (start: string): Schedule => ({
      type: 'recurring',
      weekdays: [4],
      start,
      end: '20:00',
      spots: 3,
    })
    expect(buildSessions(thursdays('18:00'), now)[0]?.startsAt).toBe('2026-12-24T23:00:00.000Z')
    expect(buildSessions(thursdays('09:00'), now)[0]?.startsAt).toBe('2026-12-31T14:00:00.000Z')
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
  const at = (
    id: string,
    day: string,
    people: Partial<Record<'applied' | 'active' | 'approved', number>> = {},
  ) => ({
    // The backend answers "+00:00", buildSessions "Z": same instant.
    id,
    starts_at: `${day}T14:00:00+00:00`,
    ends_at: `${day}T17:00:00+00:00`,
    applied: 0,
    active: 0,
    approved: 0,
    ...people,
  })
  const on = (day: string, end = '17', spots = 8) => ({
    startsAt: `${day}T14:00:00.000Z`,
    endsAt: `${day}T${end}:00:00.000Z`,
    spots,
  })

  it('keeps matching sessions, inserts new ones and removes the rest', () => {
    const next = [on('2026-12-26', '18'), on('2027-01-02')]
    expect(diffSessions([at('keep', '2026-12-26'), at('gone', '2026-12-27')], next)).toEqual({
      update: [{ id: 'keep', spots: 8, endsAt: '2026-12-26T18:00:00.000Z' }],
      insert: [next[1]],
      remove: ['gone'],
      replace: [],
    })
  })

  it('sends the people of a missing date to the closest new one', () => {
    const next = [on('2026-12-26'), on('2027-01-02')]
    const old = at('taken', '2027-01-01', { applied: 3, active: 2, approved: 1 })
    expect(diffSessions([old], next)).toEqual({
      update: [],
      insert: next,
      remove: [],
      replace: [
        { id: 'taken', startsAt: old.starts_at, endsAt: old.ends_at, active: 2, to: next[1] },
      ],
    })
  })

  it('treats a new end time as another date when someone applied', () => {
    const next = [on('2026-12-26', '18')]
    const diff = diffSessions([at('taken', '2026-12-26', { applied: 1, active: 1 })], next)
    expect(diff.insert).toEqual(next)
    expect(diff.replace).toMatchObject([{ id: 'taken', to: next[0] }])
  })

  it('never sets spots below the approved count', () => {
    const old = at('taken', '2026-12-26', { applied: 4, active: 3, approved: 3 })
    expect(diffSessions([old], [on('2026-12-26', '17', 2)])).toEqual({
      update: [{ id: 'taken', spots: 3 }],
      insert: [],
      remove: [],
      replace: [],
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
