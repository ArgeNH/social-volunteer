import { describe, expect, test } from 'vitest'

import { organizationSchema } from './schema'

const complete = {
  name: 'Fundación Manos Unidas',
  legal_id: '900.123.456-7',
  website: 'https://manosunidas.org',
  socials: { instagram: 'https://instagram.com/manosunidas' },
  description: 'Acompañamos a familias de Bogotá con comida y tutorías para niños.',
  city: 'Bogotá',
  region: 'Cundinamarca',
}

describe('organizationSchema', () => {
  test('accepts a complete organization', () => {
    expect(organizationSchema.parse(complete)).toEqual(complete)
  })

  test('rejects a website without https', () => {
    const r = organizationSchema.safeParse({ ...complete, website: 'http://manosunidas.org' })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.path).toEqual(['website'])
  })

  test('rejects a short description', () => {
    const r = organizationSchema.safeParse({ ...complete, description: 'a'.repeat(29) })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.path).toEqual(['description'])
  })

  test('trims and drops empty optional socials', () => {
    const out = organizationSchema.parse({
      ...complete,
      name: '  Fundación Manos Unidas  ',
      website: '',
      socials: { instagram: ' https://instagram.com/manosunidas ', facebook: '', x: '   ' },
    })
    expect(out.name).toBe('Fundación Manos Unidas')
    expect('website' in out && out.website !== undefined).toBe(false)
    expect(out.socials).toStrictEqual({ instagram: 'https://instagram.com/manosunidas' })
  })
})
