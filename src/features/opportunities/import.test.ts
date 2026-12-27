import { describe, expect, test } from 'vitest'

import { importModelOutput } from './import'

// 22:00 on Friday 18 December in Bogotá, already Saturday 19 in UTC.
const fridayNight = new Date('2026-12-19T03:00:00Z')

const out = (o: Record<string, unknown>) => JSON.stringify(o)

describe('importModelOutput', () => {
  test('an answer that is not JSON gives nothing', () => {
    expect(importModelOutput('Lo siento, no puedo ayudar con eso.', fridayNight)).toBeNull()
    expect(importModelOutput('{"title": "Huerta", ', fridayNight)).toBeNull()
  })

  test('a complete answer fills the form and leaves nothing to review', () => {
    const raw = `\`\`\`json
${out({
  title: 'Huerta comunitaria en Suba',
  description: 'Ayúdanos a sembrar y cuidar la huerta del barrio con los vecinos.',
  cause: 'environment',
  city: 'Bogotá',
  address: 'Calle 145 # 91-19',
  date: '2027-01-16',
  start: '09:00',
  end: '12:00',
  min_age: 18,
  skills: ['Jardinería', 'Paciencia'],
  languages: ['ES', 'en'],
  includes: { food: true, transport: false },
  contact: 'huerta@example.org',
})}
\`\`\``
    expect(importModelOutput(raw, fridayNight)).toEqual({
      values: {
        title: 'Huerta comunitaria en Suba',
        description: 'Ayúdanos a sembrar y cuidar la huerta del barrio con los vecinos.',
        cause: 'environment',
        city: 'Bogotá',
        address: 'Calle 145 # 91-19',
        schedule_type: 'one_off',
        date: '2027-01-16',
        start: '09:00',
        end: '12:00',
        min_age: 18,
        skills: ['Jardinería', 'Paciencia'],
        languages: ['es', 'en'],
        includes: { transport: false, food: true, certificate: false },
        contact: 'huerta@example.org',
      },
      review: [],
    })
  })

  test('fields the model did not find stay empty and are marked to review', () => {
    expect(
      importModelOutput(out({ title: 'Huerta comunitaria', city: null }), fridayNight),
    ).toEqual({
      values: {
        title: 'Huerta comunitaria',
        skills: [],
        languages: [],
        includes: { transport: false, food: false, certificate: false },
      },
      review: [
        'description',
        'cause',
        'city',
        'address',
        'date',
        'weekdays',
        'start',
        'end',
        'min_age',
        'skills',
        'languages',
        'includes',
        'contact',
      ],
    })
  })

  test('what is included is marked to review when the model found nothing offered', () => {
    for (const includes of [undefined, {}, { transport: false, food: false, certificate: false }])
      expect(importModelOutput(out({ title: 'Huerta', includes }), fridayNight)?.review).toContain(
        'includes',
      )
  })

  test('a cause outside the list is left for the organization to choose', () => {
    const r = importModelOutput(
      out({ title: 'Huerta comunitaria', cause: 'gardening' }),
      fridayNight,
    )
    expect(r?.values.cause).toBeUndefined()
    expect(r?.review).toContain('cause')
    expect(r?.values.title).toBe('Huerta comunitaria')
  })

  test('a minimum age under 18 or not a number is marked to review, not changed', () => {
    for (const min_age of [16, '18+', 120])
      expect(importModelOutput(out({ min_age }), fridayNight)?.review).toContain('min_age')
  })

  describe('dates', () => {
    const dated = (o: Record<string, unknown>) => {
      const r = importModelOutput(out(o), fridayNight)
      return {
        schedule_type: r?.values.schedule_type,
        date: r?.values.date,
        weekdays: r?.values.weekdays,
        review: r?.review.filter((k) => ['date', 'weekdays', 'start', 'end'].includes(k)),
      }
    }

    test('relative days count from today in Bogotá, not UTC', () => {
      expect(dated({ when: 'tomorrow', start: '08:00', end: '10:00' })).toEqual({
        schedule_type: 'one_off',
        date: '2026-12-19',
        weekdays: undefined,
        review: [],
      })
      expect(dated({ when: 'saturday' }).date).toBe('2026-12-19')
      expect(dated({ when: 'next_week' }).date).toBe('2026-12-21')
    })

    test('a date without a year is its next occurrence from today', () => {
      expect(dated({ date: '12-18' }).date).toBe('2026-12-18')
      expect(dated({ date: '03-15' }).date).toBe('2027-03-15')
      expect(dated({ date: '12-17' }).date).toBe('2027-12-17')
    })

    test('an explicit date wins over a conflicting relative expression and marks date to review', () => {
      expect(dated({ date: '2027-01-09', when: 'saturday', start: '08:00', end: '10:00' })).toEqual(
        {
          schedule_type: 'one_off',
          date: '2027-01-09',
          weekdays: undefined,
          review: ['date'],
        },
      )
      expect(dated({ date: '01-09', when: 'saturday', start: '08:00', end: '10:00' })).toEqual({
        schedule_type: 'one_off',
        date: '2027-01-09',
        weekdays: undefined,
        review: ['date'],
      })
    })

    test('an explicit date agreeing with a relative expression needs no review', () => {
      expect(dated({ date: '2026-12-19', when: 'saturday', start: '08:00', end: '10:00' })).toEqual(
        {
          schedule_type: 'one_off',
          date: '2026-12-19',
          weekdays: undefined,
          review: [],
        },
      )
    })

    test('a relative expression is used as fallback when the explicit date is past or invalid', () => {
      expect(dated({ date: '2026-12-17', when: 'saturday', start: '08:00', end: '10:00' })).toEqual(
        {
          schedule_type: 'one_off',
          date: '2026-12-19',
          weekdays: undefined,
          review: [],
        },
      )
      expect(dated({ date: 'el sábado', when: 'saturday', start: '08:00', end: '10:00' })).toEqual({
        schedule_type: 'one_off',
        date: '2026-12-19',
        weekdays: undefined,
        review: [],
      })
    })

    test('a past or invalid date is left to review', () => {
      const past = dated({ date: '2026-12-17' })
      expect(past.date).toBeUndefined()
      expect(past.review).toContain('date')
      expect(dated({ date: '2027-02-30' }).date).toBeUndefined()
      expect(dated({ date: 'el sábado' }).date).toBeUndefined()
    })

    test('weekly days make a recurring schedule', () => {
      expect(
        dated({ weekdays: ['saturday', 'sunday', 'funday'], start: '09:00', end: '12:00' }),
      ).toEqual({
        schedule_type: 'recurring',
        date: undefined,
        weekdays: [6, 0],
        review: [],
      })
    })

    test('an end time not after the start is left to review', () => {
      expect(dated({ when: 'today', start: '12:00', end: '09:00' }).review).toEqual(['end'])
      expect(dated({ when: 'today', start: '9am', end: '12:00' }).review).toEqual(['start'])
    })
  })
})
