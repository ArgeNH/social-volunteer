import { expect, test } from 'vitest'

import { applyErrorKey, cancelErrorKey } from './errors'

test('applyErrorKey maps adult_required, no_spots and unique violations', () => {
  expect(applyErrorKey({ code: 'P0001', message: 'adult_required' })).toBe('adult_required')
  expect(applyErrorKey({ code: 'P0001', message: 'no_spots' })).toBe('no_spots')
  expect(applyErrorKey({ code: 'P0001', message: 'already_applied' })).toBe('already')
  expect(applyErrorKey({ code: '23505', message: 'duplicate key value' })).toBe('already')
  expect(applyErrorKey({ code: 'WRITE_CONFLICT' })).toBe('already')
  expect(applyErrorKey({ code: 'P0001', message: 'session_not_open' })).toBe('closed')
  expect(applyErrorKey({ code: 'P0001', message: 'own_organization' })).toBe('closed')
  expect(applyErrorKey({ code: '42501', message: 'not_authenticated' })).toBe('login')
  expect(applyErrorKey({ code: 'XX000', message: 'boom' })).toBe('unknown')
  expect(applyErrorKey({})).toBe('unknown')
})

test('cancelErrorKey maps session_started and falls back to cancel', () => {
  expect(cancelErrorKey({ code: 'P0001', message: 'session_started' })).toBe('session_started')
  expect(cancelErrorKey({ code: 'P0001', message: 'ERROR: session_started' })).toBe(
    'session_started',
  )
  expect(cancelErrorKey({ code: '42501', message: 'not_allowed' })).toBe('cancel')
  expect(cancelErrorKey({ code: '42501', message: 'not_authenticated' })).toBe('cancel')
  expect(cancelErrorKey({})).toBe('cancel')
})
