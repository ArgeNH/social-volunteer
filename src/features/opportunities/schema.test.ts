import { describe, expect, test } from 'vitest'

import { parseOpportunity } from './schema'

function form(extra: Record<string, string | string[]> = {}): FormData {
  const base: Record<string, string | string[]> = {
    title: 'Huerta comunitaria en Suba',
    description: 'Ayúdanos a sembrar y cuidar la huerta del barrio con los vecinos.',
    cause: 'environment',
    address: 'Calle 145 # 91-19',
    city: 'Bogotá',
    region: 'Cundinamarca',
    lat: '4.7416',
    lng: '-74.0836',
    duration_hours: '3',
    min_age: '18',
    skills: 'jardinería, paciencia',
    languages: 'es',
    contact: 'huerta@example.org',
    schedule_type: 'one_off',
    date: '2027-01-16',
    start: '09:00',
    end: '12:00',
    spots: '10',
    ...extra,
  }
  const f = new FormData()
  for (const [k, v] of Object.entries(base))
    for (const item of Array.isArray(v) ? v : [v]) f.append(k, item)
  return f
}

describe('parseOpportunity', () => {
  test('onsite requires a pin', () => {
    const r = parseOpportunity(form({ lat: '', lng: '' }))
    expect(r.success).toBe(false)
    expect(r.error?.issues.map((i) => i.path.at(-1))).toContain('lat')
  })

  test('remote ignores the pin', () => {
    const r = parseOpportunity(form({ is_remote: 'on', lat: '4.7', lng: '' }))
    expect(r.success).toBe(true)
    expect(r.data).toMatchObject({ is_remote: true, lat: null, lng: null })
  })

  test('min_age below 18 is rejected', () => {
    const r = parseOpportunity(form({ min_age: '17' }))
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.path).toEqual(['min_age'])
  })

  test('parses a recurring schedule from form data', () => {
    const f = form({ schedule_type: 'recurring', date: '' })
    for (const [k, v] of new URLSearchParams('weekdays=6&weekdays=0')) f.append(k, v)
    const r = parseOpportunity(f)
    expect(r.success).toBe(true)
    expect(r.data?.schedule).toEqual({
      type: 'recurring',
      weekdays: [6, 0],
      start: '09:00',
      end: '12:00',
      spots: 10,
    })
    expect(r.data).toMatchObject({
      is_remote: false,
      lat: 4.7416,
      lng: -74.0836,
      skills: ['jardinería', 'paciencia'],
      languages: ['es'],
      includes: { transport: false, food: false, certificate: false },
      auto_approve: false,
    })
  })
})
