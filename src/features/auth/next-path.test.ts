import { describe, expect, it } from 'vitest'

import { safeNext, signInHref } from './next-path'

describe('safeNext', () => {
  it('keeps same-site paths', () => {
    expect(safeNext('/voluntariados/abc')).toBe('/voluntariados/abc')
  })
  it('keeps the filters of the page it came from', () => {
    const { query } = signInHref('/buscar?q=perros&causa=animals')
    expect(safeNext('next' in query ? query.next : '')).toBe('/buscar?q=perros&causa=animals')
  })
  it('drops other sites and junk', () => {
    for (const v of ['//evil.com', '/\\evil.com', 'https://evil.com', 'x', '', undefined, ['/a']])
      expect(safeNext(v)).toBe('')
  })
})
