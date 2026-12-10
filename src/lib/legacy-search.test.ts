import { expect, test } from 'vitest'

import { legacySearchRedirect } from './legacy-search'

const at = (path: string) => new URL(path, 'https://x.test')

test('a search saved at the home page with its filters moves to /buscar', () => {
  expect(legacySearchRedirect(at('/es?radius=25&cause=animals'))?.href).toBe(
    'https://x.test/es/buscar?radius=25&cause=animals',
  )
  expect(legacySearchRedirect(at('/en?lat=4.6&lng=-74.1'))?.pathname).toBe('/en/buscar')
})

test('the home page itself and other pages do not redirect', () => {
  expect(legacySearchRedirect(at('/es'))).toBeNull()
  expect(legacySearchRedirect(at('/es/buscar?radius=25'))).toBeNull()
  expect(legacySearchRedirect(at('/es/favoritos'))).toBeNull()
  // Only search params move the page; tracking params alone do not.
  expect(legacySearchRedirect(at('/es?utm_source=x'))).toBeNull()
})
