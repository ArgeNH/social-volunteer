import { expect, test } from 'vitest'

import { orgBadge } from './org-badge'

const org = { status: 'verified', owner_user_id: 'user-1', is_sample: false } as const

test('a verified organization with an administrator is verified', () => {
  expect(orgBadge(org)).toBe('verified')
})

test('a real organization without an administrator is unclaimed', () => {
  expect(orgBadge({ ...org, owner_user_id: null })).toBe('unclaimed')
})

test('a sample organization has no badge, with or without an owner', () => {
  expect(orgBadge({ ...org, owner_user_id: null, is_sample: true })).toBeNull()
  expect(orgBadge({ ...org, is_sample: true })).toBeNull()
})

test('an organization with an administrator still under review has no badge', () => {
  expect(orgBadge({ ...org, status: 'pending' })).toBeNull()
  expect(orgBadge({ ...org, status: 'rejected' })).toBeNull()
})
