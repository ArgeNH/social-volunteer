import { expect, test } from 'vitest'

import { orgStatusPillClass } from './status-pill'

test('uses high-contrast foreground text for pending organizations on card surfaces', () => {
  const cardPending = orgStatusPillClass('pending', 'card')
  expect(cardPending).toContain('bg-soft')
  expect(cardPending).toContain('text-foreground')
  expect(cardPending).not.toContain('text-white')
})

test('keeps white-on-indigo styling for pending organizations on indigo bands', () => {
  expect(orgStatusPillClass('pending', 'indigo')).toBe('bg-white/15 text-white')
})

test('returns DESIGN.md tokens for verified and rejected statuses on both surfaces', () => {
  for (const surface of ['indigo', 'card'] as const) {
    expect(orgStatusPillClass('verified', surface)).toBe('bg-sun text-ink')
    expect(orgStatusPillClass('rejected', surface)).toBe('bg-danger text-white dark:text-ink')
  }
})
