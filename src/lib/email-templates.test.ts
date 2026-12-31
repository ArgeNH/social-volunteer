import { expect, test } from 'vitest'

import {
  renderChangeEmail,
  renderClaimEmail,
  renderDigestEmail,
  renderEmail,
  renderOrganizationEmail,
  renderReviewRequestEmail,
} from './email-templates'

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
  for (const k of [
    'received',
    'approved',
    'rejected',
    'reminder',
    'application_pending',
    'volunteer_cancelled',
    'certificate_available',
  ] as const)
    for (const l of ['es', 'en'] as const) {
      const m = renderEmail(k, l, vars)
      expect(m.subject).not.toMatch(/email\./)
      expect(m.text).not.toMatch(/email\./)
    }
})

test('a cancellation mentions the spot only when one opened', () => {
  const opened = renderEmail('volunteer_cancelled', 'es', { ...vars, spotOpened: true })
  expect(opened.text).toContain('Se liberó un cupo')
  expect(opened.html).toContain('Se liberó un cupo')
  expect(renderEmail('volunteer_cancelled', 'es', vars).text).not.toContain('cupo')
})

test('the change email lists every date with its hours and escapes the texts', () => {
  const change = {
    volunteerName: 'Ana <i>',
    opportunityTitle: 'Siembra',
    orgName: 'Fundación Verde',
    byModeration: false,
    dates: [
      {
        startsAt: '2026-12-27T15:00:00Z',
        endsAt: '2026-12-27T18:00:00Z',
        previousStartsAt: '2026-12-26T15:00:00Z',
        previousEndsAt: '2026-12-26T17:00:00Z',
      },
    ],
    url: 'https://example.org/es/mis-postulaciones',
  }
  const moved = renderChangeEmail('moved', 'es', change)
  expect(moved.text).toMatch(/Antes: 26 de diciembre.+12:00\n {2}Ahora: 27 de diciembre.+13:00/)
  expect(moved.html).toContain('Ana &#60;i&#62;')
  const cancelled = renderChangeEmail('cancelled', 'en', change)
  expect(cancelled.text).toContain('Fundación Verde canceled this date of "Siembra"')
  const hidden = renderChangeEmail('cancelled', 'es', { ...change, byModeration: true })
  expect(hidden.text).not.toContain('Fundación Verde canceló')
  expect([moved, cancelled, hidden].map((m) => m.subject + m.text).join()).not.toMatch(/email\./)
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

test('the organization email gives the reason only when rejected, escaped', () => {
  const vars = { orgName: 'Verde <i>', url: 'https://example.org/es/organizacion' }
  const no = renderOrganizationEmail('rejected', 'es', { ...vars, reason: 'Falta <b>NIT</b>' })
  expect(no.text).toContain('Motivo: Falta <b>NIT</b>')
  expect(no.html).not.toMatch(/<i>|<b>/)
  const yes = renderOrganizationEmail('approved', 'en', { ...vars, reason: null })
  expect(yes.text).not.toContain('Reason')
  expect(yes.text).toContain(vars.url)
  expect(no.text + yes.text + no.subject + yes.subject).not.toMatch(/email\./)
})

test('the confirmation of a registration says it is under review, escaped', () => {
  const vars = { orgName: 'Verde <i>', reason: null, url: 'https://example.org/es/organizacion' }
  const es = renderOrganizationEmail('organization_received', 'es', vars)
  expect(es.subject).toBe('Recibimos Verde <i>')
  expect(es.text).toContain('en revisión')
  expect(es.text).toContain(vars.url)
  expect(es.html).not.toContain('<i>')
  const en = renderOrganizationEmail('organization_received', 'en', vars)
  expect(en.text).toContain('under review')
  expect(es.text + en.text + es.html + en.html).not.toMatch(/email\./)
})

test('the notice of a hidden opportunity and of a new review render in both languages, escaped', () => {
  const vars = {
    orgName: 'Verde <i>',
    opportunityTitle: 'Siembra <b>',
    reason: null,
    url: 'https://example.org',
  }
  const hidden = renderOrganizationEmail('opportunity_hidden', 'es', vars)
  expect(hidden.subject).toBe('Ocultamos tu voluntariado: Siembra <b>')
  expect(hidden.text).toContain('Ir a mi organización: https://example.org')
  const review = renderOrganizationEmail('review_created', 'es', vars)
  expect(review.text).toContain('Leer la reseña: https://example.org')
  const en = [
    renderOrganizationEmail('opportunity_hidden', 'en', vars),
    renderOrganizationEmail('review_created', 'en', vars),
  ]
  expect(en.map((m) => m.subject)).toEqual([
    'We hid your opportunity: Siembra <b>',
    'New review of Verde <i>',
  ])
  for (const m of [hidden, review, ...en]) {
    expect(m.html).not.toMatch(/<i>|<b>/)
    expect(m.subject + m.text + m.html).not.toMatch(/email\./)
  }
})

test('the reminder of hours counts who is missing and says when it was', () => {
  const render = (locale: 'es' | 'en', volunteers: number) =>
    renderOrganizationEmail('hours_to_confirm', locale, {
      orgName: 'Verde',
      opportunityTitle: 'Siembra <b>',
      session: { startsAt: '2026-12-27T15:00:00Z', volunteers },
      reason: null,
      url: 'https://example.org',
    })
  expect(render('es', 1).text).toContain('1 voluntario aprobado sigue')
  expect(render('es', 2).text).toContain('27 de diciembre de 2026')
  const en = render('en', 2)
  expect(en.text).toContain('2 approved volunteers still have')
  expect(en.text).toContain('Confirm hours: https://example.org')
  expect(en.html).not.toContain('<b>')
})

test('every notice to an admin renders in both locales', () => {
  for (const topic of ['organization', 'manage', 'remove', 'opportunity', 'review'] as const)
    for (const locale of ['es', 'en'] as const) {
      const vars = { name: "D'Avila {x}", url: 'https://example.org/admin' }
      const m = renderReviewRequestEmail(topic, locale, vars)
      expect(m.subject).toContain(vars.name)
      expect(m.text).toContain(vars.name)
      expect(m.subject + m.text + m.html).not.toMatch(/email\./)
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
