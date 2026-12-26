import { expect, test } from 'vitest'

import { orgStatusPillClass } from './status-pill'

test('uses high-contrast foreground text for pending organizations on card surfaces', () => {
  const cardPending = orgStatusPillClass('pending', 'card')
  expect(cardPending).toContain('bg-soft')
  expect(cardPending).toContain('text-foreground')
  expect(cardPending).not.toContain('text-white')
})

test('keeps pending organizations readable on the pink band', () => {
  expect(orgStatusPillClass('pending', 'band')).toBe('bg-white text-plum')
})

test('returns DESIGN.md tokens for verified and rejected statuses on both surfaces', () => {
  for (const surface of ['band', 'card'] as const) {
    expect(orgStatusPillClass('verified', surface)).toBe('bg-green text-white')
    expect(orgStatusPillClass('rejected', surface)).toBe('bg-danger text-background')
  }
})
