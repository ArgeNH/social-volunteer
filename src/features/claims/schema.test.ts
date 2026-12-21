import { expect, test } from 'vitest'

import { claimErrorKey, claimSchema, emailMatchesSite } from './schema'

test('an email matches the site only through its domain', () => {
  expect(emailMatchesSite('info@calidris.org.co', 'https://calidris.org.co')).toBe(true)
  expect(emailMatchesSite('ana@techo.org', 'https://colombia.techo.org/voluntariado')).toBe(true)
  expect(emailMatchesSite('ana@correo.saciar.org.co', 'https://www.saciar.org.co')).toBe(true)
  expect(emailMatchesSite('calidris.org.co@gmail.com', 'https://calidris.org.co')).toBe(false)
  expect(emailMatchesSite('ana@otracalidris.org.co', 'https://calidris.org.co')).toBe(false)
  expect(emailMatchesSite('ana@example.org', null)).toBe(false)
})

test('validates the claim and trims it', () => {
  const ok = { role_title: ' Dirección ', legal_id: '900123456-7', email: ' A@B.org ', message: '' }
  expect(claimSchema.parse(ok)).toEqual({ ...ok, role_title: 'Dirección', email: 'a@b.org' })
  for (const bad of [{ role_title: 'x' }, { legal_id: '¡no!' }, { email: 'nada' }])
    expect(claimSchema.safeParse({ ...ok, ...bad }).success).toBe(false)
})

test('maps database errors, with a fallback', () => {
  expect(claimErrorKey({ message: 'P0001: has_organization' })).toBe('has_organization')
  expect(claimErrorKey({ message: 'boom' })).toBe('unknown')
})
