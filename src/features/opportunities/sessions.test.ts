import { describe, expect, it } from 'vitest'

import { buildSessions, recurrenceText, type Schedule } from './sessions'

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
