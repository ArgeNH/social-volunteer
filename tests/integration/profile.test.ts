import { afterAll, expect, test } from 'vitest'

import { deleteCreatedUsers, newUser } from './helpers'

import { ensureProfile } from '@/features/profile/ensure-profile'

afterAll(() => {
  deleteCreatedUsers()
})

test('ensureProfile is idempotent and keeps the first profile', async () => {
  const u = await newUser('profile')
  const client = u.client
  await ensureProfile(client, { id: u.id, name: 'Primera' }, 'es')
  await ensureProfile(client, { id: u.id, name: 'Segunda' }, 'en')
  const { data } = await u.client.from('profiles').select('display_name, locale')
  expect(data).toEqual([{ display_name: 'Primera', locale: 'es' }])
})
