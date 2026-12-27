import { expect, test } from 'vitest'

import { oldSourceYear } from './public-call'

test('warns only about sources unchanged for more than 12 months', () => {
  expect(oldSourceYear('2022-12-19', '2026-12-20')).toBe('2022')
  expect(oldSourceYear('2025-12-19', '2026-12-20')).toBe('2025')
  expect(oldSourceYear('2025-12-20', '2026-12-20')).toBeNull()
  expect(oldSourceYear(null, '2026-12-20')).toBeNull()
})
