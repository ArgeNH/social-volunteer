import { expect, test } from 'vitest'

import { renderDigestEmail, renderEmail } from './email-templates'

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

const digestVars = {
  volunteerName: 'Ana <script>',
  exploreUrl: 'https://example.org/es/buscar',
  unsubscribeUrl: 'https://example.org/es/baja-resumen?token=abc.def',
  items: [
    {
      title: 'Siembra <b>urbana</b>',
      orgName: 'Fundación Verde',
      cause: 'environment' as const,
      nextSessionAt: '2026-12-27T15:00:00Z',
      isRemote: false,
      city: 'Bogotá',
      distanceKm: 3.4,
      url: 'https://example.org/es/voluntariados/opp-1',
      isPublicCall: false,
    },
    {
      title: 'Tutoría virtual',
      orgName: 'Red Educativa',
      cause: 'education' as const,
      nextSessionAt: '2026-12-28T16:00:00Z',
      isRemote: true,
      city: null,
      distanceKm: null,
      url: 'https://example.org/es/voluntariados/opp-2',
      isPublicCall: true,
    },
  ],
}

test('renderDigestEmail renders ES html and text with escaped content, opportunity links, and unsubscribe link', () => {
  const m = renderDigestEmail('es', digestVars)
  expect(m.subject).toContain('resumen semanal')
  expect(m.text).toContain('Siembra <b>urbana</b>')
  expect(m.text).toContain('https://example.org/es/voluntariados/opp-1')
  expect(m.text).toContain('https://example.org/es/voluntariados/opp-2')
  expect(m.text).toContain('https://example.org/es/baja-resumen?token=abc.def')
  expect(m.text).toContain('Remoto')
  expect(m.html).toContain('&#60;script&#62;')
  expect(m.html).toContain('&#60;b&#62;urbana&#60;/b&#62;')
  expect(m.html).not.toContain('<script>')
  expect(m.html).toContain('href="https://example.org/es/voluntariados/opp-1"')
  expect(m.html).toContain('href="https://example.org/es/baja-resumen?token=abc.def"')
  expect(m.html).toContain('Convocatoria pública')
})

test('renderDigestEmail renders EN html and text cleanly', () => {
  const m = renderDigestEmail('en', {
    ...digestVars,
    exploreUrl: 'https://example.org/en/buscar',
    unsubscribeUrl: 'https://example.org/en/baja-resumen?token=abc.def',
  })
  expect(m.subject).toContain('weekly volunteer digest')
  expect(m.text).toContain('December 27')
  expect(m.text).toContain('Remote')
  expect(m.text).toContain('https://example.org/en/baja-resumen?token=abc.def')
  expect(m.html).toContain('Public call')
  expect(m.html).not.toMatch(/email\.digest/)
})
