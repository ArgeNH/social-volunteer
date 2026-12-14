import { expect, test } from 'vitest'

import { averageRating } from './rating'

test('averages the ratings, and has none without reviews', () => {
  expect(averageRating([{ rating: 5 }, { rating: 4 }])).toBe(4.5)
  expect(averageRating([])).toBeNull()
})
