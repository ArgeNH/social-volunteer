import { expect, test } from 'vitest'

import { applicationRowActions } from './row-actions'

test('future approved application shows calendar and cancel actions', () => {
  expect(applicationRowActions({ status: 'approved', isPast: false })).toEqual({
    calendar: true,
    cancel: true,
  })
})

test('future pending application shows only cancel action', () => {
  expect(applicationRowActions({ status: 'pending', isPast: false })).toEqual({
    calendar: false,
    cancel: true,
  })
})

test('past sessions hide calendar and cancel actions regardless of status', () => {
  expect(applicationRowActions({ status: 'approved', isPast: true })).toEqual({
    calendar: false,
    cancel: false,
  })
  expect(applicationRowActions({ status: 'pending', isPast: true })).toEqual({
    calendar: false,
    cancel: false,
  })
  expect(applicationRowActions({ status: 'cancelled', isPast: true })).toEqual({
    calendar: false,
    cancel: false,
  })
  expect(applicationRowActions({ status: 'rejected', isPast: true })).toEqual({
    calendar: false,
    cancel: false,
  })
})

test('cancelled and rejected future applications hide calendar and cancel actions', () => {
  expect(applicationRowActions({ status: 'cancelled', isPast: false })).toEqual({
    calendar: false,
    cancel: false,
  })
  expect(applicationRowActions({ status: 'rejected', isPast: false })).toEqual({
    calendar: false,
    cancel: false,
  })
})
