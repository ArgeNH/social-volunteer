import { expect, test } from 'vitest'

import { renderClaimEmail, renderDigestEmail, renderEmail } from './email-templates'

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

test('the claim email states the decision and escapes the reason', () => {
  const claim = {
    claimKind: 'manage' as const,
    orgName: 'Saciar <i>',
    url: 'https://example.org/es/organizacion',
  }
  const yes = renderClaimEmail('approved', 'es', { ...claim, reason: null })
  expect(yes.subject).toBe('Ya puedes administrar Saciar <i> en Una Mano')
  expect(yes.text).toContain(claim.url)
  expect(yes.text).not.toContain('Motivo')
  expect(yes.html).not.toContain('<i>')

  const no = renderClaimEmail('rejected', 'es', { ...claim, reason: 'No <b>contestan</b>' })
  expect(no.text).toContain('Motivo: No <b>contestan</b>')
  expect(no.html).toContain('No &#60;b&#62;contestan&#60;/b&#62;')
})

test('a claim lost to another person explains it in the language of the requester', () => {
  const vars = {
    claimKind: 'manage' as const,
    orgName: 'Saciar',
    url: 'https://example.org',
    reason: 'other_approved',
  }
  expect(renderClaimEmail('rejected', 'es', vars).text).toContain('la solicitud de otra persona')
  const en = renderClaimEmail('rejected', 'en', vars)
  expect(en.text).toContain("another person's request")
  expect(en.html + en.text + en.subject).not.toMatch(/other_approved|email\.|claims\./)
})

test('the email about a removal never offers to manage the organization', () => {
  const vars = { claimKind: 'remove' as const, orgName: 'Saciar', url: 'https://example.org' }
  const yes = renderClaimEmail('approved', 'es', { ...vars, reason: null })
  expect(yes.subject).toBe('Saciar ya no aparece en Una Mano')
  expect(yes.text).not.toMatch(/administrar/)
  const no = renderClaimEmail('rejected', 'en', { ...vars, reason: 'org_removed' })
  expect(no.subject).toBe("We didn't approve your request to remove Saciar")
  expect(no.text).toContain('after another request')
  expect(no.html + no.text).not.toMatch(/org_removed|email\.|claims\./)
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
