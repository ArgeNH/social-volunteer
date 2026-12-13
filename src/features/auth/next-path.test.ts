import { describe, expect, it } from 'vitest'

import { safeNext } from './next-path'

describe('safeNext', () => {
  it('keeps same-site paths', () => {
    expect(safeNext('/voluntariados/abc')).toBe('/voluntariados/abc')
  })
  it('drops other sites and junk', () => {
    for (const v of ['//evil.com', '/\\evil.com', 'https://evil.com', 'x', '', undefined, ['/a']])
      expect(safeNext(v)).toBe('')
  })
})
