import { expect, test } from 'vitest'

import { initials, isActive } from './nav-helpers'

test('initials: two words, one word, an email, blanks', () => {
  expect(initials('Arge Niño')).toBe('AN')
  expect(initials('maría josé pérez')).toBe('MJ')
  expect(initials('maria')).toBe('M')
  expect(initials('arge@correo.co')).toBe('A')
  expect(initials('  ')).toBe('?')
})

test('isActive: the page and its children, not its siblings', () => {
  expect(isActive('/organizacion', '/organizacion')).toBe(true)
  expect(isActive('/organizacion/oportunidades/nueva', '/organizacion')).toBe(true)
  expect(isActive('/organizacion-x', '/organizacion')).toBe(false)
  expect(isActive('/buscar', '/favoritos')).toBe(false)
})
