import { expect, test } from 'vitest'

import { isAllDay, startsAtMidnight } from './dates'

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
