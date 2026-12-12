import { expect, test } from 'vitest'

import { renderEmail } from './email-templates'

const vars = {
  opportunityTitle: 'Siembra <b>de árboles</b>',
  orgName: 'Fundación Verde',
  startsAt: '2026-12-27T15:00:00Z',
  volunteerName: 'Ana',
  url: 'https://example.org/mis-postulaciones',
}

test('es contains the title and the local date', () => {
  const m = renderEmail('reminder', 'es', vars)
  expect(m.text).toContain('Siembra <b>de árboles</b>')
  expect(m.text).toContain('27 de diciembre')
  expect(m.html).toContain('&#60;b&#62;')
  expect(m.html).not.toContain('<b>de')
  expect(m.html).toContain('href="https://example.org/mis-postulaciones"')
})

test('en contains the title and the local date', () => {
  const m = renderEmail('approved', 'en', vars)
  expect(m.subject).toContain('Siembra')
  expect(m.text).toContain('December 27')
})

test('every kind renders in both locales', () => {
  for (const k of ['received', 'approved', 'rejected', 'reminder'] as const)
    for (const l of ['es', 'en'] as const) {
      const m = renderEmail(k, l, vars)
      expect(m.subject).not.toMatch(/email\./)
      expect(m.text).not.toMatch(/email\./)
    }
})
