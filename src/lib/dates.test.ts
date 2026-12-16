import { expect, test } from 'vitest'

import { isAllDay, isoWeekKeyInBogota, startsAtMidnight } from './dates'

test('a session from 00:00 to 23:59 Bogotá time is all-day', () => {
  expect(isAllDay('2027-01-22T00:00:00-05:00', '2027-01-30T23:59:00-05:00')).toBe(true)
  expect(isAllDay('2027-01-22T05:00:00+00:00', '2027-01-23T04:59:00+00:00')).toBe(true)
})

test('a session with hours is not all-day', () => {
  expect(isAllDay('2027-01-22T08:00:00-05:00', '2027-01-22T16:00:00-05:00')).toBe(false)
  expect(isAllDay('2027-01-22T00:00:00-05:00', '2027-01-22T12:00:00-05:00')).toBe(false)
})

test('startsAtMidnight reads Bogotá time', () => {
  expect(startsAtMidnight('2027-01-22T05:00:00+00:00')).toBe(true)
  expect(startsAtMidnight('2027-01-22T00:00:00+00:00')).toBe(false)
})

test('isoWeekKeyInBogota rolls over at Monday 00:00 Bogotá (05:00 UTC)', () => {
  // 2026-12-20 is Sunday in Bogotá (W51); 2026-12-21 is Monday (W52).
  expect(isoWeekKeyInBogota(new Date('2026-12-21T04:59:59Z'))).toBe('2026-W51')
  expect(isoWeekKeyInBogota(new Date('2026-12-21T05:00:00Z'))).toBe('2026-W52')
})

test('isoWeekKeyInBogota handles ISO year boundaries', () => {
  // 2025-12-29 (Mon) belongs to ISO week 2026-W01.
  expect(isoWeekKeyInBogota(new Date('2025-12-29T12:00:00-05:00'))).toBe('2026-W01')
  // 2026 has 53 ISO weeks; 2027-01-01 (Fri) is still 2026-W53, 2027-01-04 (Mon) is 2027-W01.
  expect(isoWeekKeyInBogota(new Date('2026-12-31T12:00:00-05:00'))).toBe('2026-W53')
  expect(isoWeekKeyInBogota(new Date('2027-01-01T12:00:00-05:00'))).toBe('2026-W53')
  expect(isoWeekKeyInBogota(new Date('2027-01-04T12:00:00-05:00'))).toBe('2027-W01')
})
