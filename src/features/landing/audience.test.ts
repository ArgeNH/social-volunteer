import { expect, test } from 'vitest'

import { isLanding } from './audience'

test('both audience routes are the landing', () => {
  expect(isLanding('/')).toBe(true)
  expect(isLanding('/para-organizaciones')).toBe(true)
  expect(isLanding('/organizacion')).toBe(false)
  expect(isLanding('/buscar')).toBe(false)
})
