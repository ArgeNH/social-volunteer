import { expect, test } from 'vitest'

import { isCause } from './causes'

test('isCause', () => {
  expect(isCause('animals')).toBe(true)
  expect(isCause('cats')).toBe(false)
  expect(isCause(3)).toBe(false)
})
