import { expect, test } from 'vitest'

import { claimErrorKey, claimSchema, emailMatchesSite, sameSite } from './schema'

test('an email matches the site only through its domain', () => {
  expect(emailMatchesSite('info@calidris.org.co', 'https://calidris.org.co')).toBe(true)
  expect(emailMatchesSite('ana@techo.org', 'https://colombia.techo.org/voluntariado')).toBe(true)
  expect(emailMatchesSite('ana@correo.saciar.org.co', 'https://www.saciar.org.co')).toBe(true)
  expect(emailMatchesSite('calidris.org.co@gmail.com', 'https://calidris.org.co')).toBe(false)
  expect(emailMatchesSite('ana@otracalidris.org.co', 'https://calidris.org.co')).toBe(false)
  expect(emailMatchesSite('ana@example.org', null)).toBe(false)
})

test('validates the claim and trims it', () => {
  const ok = {
    kind: 'manage',
    role_title: ' Dirección ',
    legal_id: '900123456-7',
    email: ' A@B.org ',
    message: '',
  }
  expect(claimSchema.parse(ok)).toEqual({ ...ok, role_title: 'Dirección', email: 'a@b.org' })
  for (const bad of [{ role_title: 'x' }, { legal_id: '¡no!' }, { email: 'nada' }])
    expect(claimSchema.safeParse({ ...ok, ...bad }).success).toBe(false)
})

test('only managing needs a NIT', () => {
  const rest = { role_title: 'Dirección', email: 'a@b.org', message: '' }
  expect(claimSchema.safeParse({ ...rest, kind: 'manage' }).success).toBe(false)
  expect(claimSchema.parse({ ...rest, kind: 'remove', legal_id: 'x' })).toEqual({
    ...rest,
    kind: 'remove',
  })
  expect(claimSchema.safeParse({ ...rest, kind: 'otra' }).success).toBe(false)
})

test('maps database errors, with a fallback', () => {
  expect(claimErrorKey({ message: 'P0001: has_organization' })).toBe('has_organization')
  expect(claimErrorKey({ message: 'boom' })).toBe('unknown')
})

test('two sites are the same when their domain is, whatever the www, case or path', () => {
  expect(sameSite('https://WWW.Saciar.org.co/voluntariado?x=1', 'https://saciar.org.co')).toBe(true)
  expect(sameSite('https://techo.org', 'https://colombia.techo.org')).toBe(true)
  expect(sameSite('https://voluntarios.saciar.org.co', 'https://www.saciar.org.co')).toBe(true)
  expect(sameSite('https://saciar.org.co', 'https://otrasaciar.org.co')).toBe(false)
  expect(sameSite('https://sac', 'https://saciar.org.co')).toBe(false)
  expect(sameSite('no es un sitio', 'no es un sitio')).toBe(false)
  expect(sameSite('', '')).toBe(false)
})

test('social networks and form builders never count as the same site', () => {
  for (const url of [
    'https://www.instagram.com/fundacion',
    'https://m.facebook.com/fundacion',
    'https://x.com/fundacion',
    'https://docs.google.com/forms/d/1',
    'https://forms.gle/abc',
    'https://linktr.ee/fundacion',
    'https://www.threads.com/@fundacion',
    'https://tally.so/r/abc',
  ])
    expect(sameSite(url, url)).toBe(false)
  expect(sameSite('https://fedex.com', 'https://fedex.com')).toBe(true)
})
