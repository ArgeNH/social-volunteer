import { afterAll, expect, test } from 'vitest'

import { deleteCreatedUsers, newUser } from './helpers'

import { ensureProfile } from '@/features/profile/ensure-profile'
import { getMyProfile, updateMyProfile } from '@/features/profile/profile-service'
import { profileSchema, toProfileUpdate } from '@/features/profile/schema'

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

test('authenticated user can update all profile preferences and clear home_city to null', async () => {
  const u = await newUser('profile-prefs', 'Ana Inicial')
  await ensureProfile(u.client, { id: u.id, name: 'Ana Inicial' }, 'es')

  const parsed = profileSchema.parse({
    display_name: 'Ana Actualizada',
    locale: 'en',
    home_city: 'Medellín',
    favorite_causes: ['education', 'environment'],
    digest_opt_in: true,
  })
  const updated = await updateMyProfile(
    u.client,
    u.id,
    toProfileUpdate(parsed, { city: 'Medellín', lat: 6.2442, lng: -75.5812 }),
  )
  expect(updated).toEqual({
    display_name: 'Ana Actualizada',
    locale: 'en',
    home_city: 'Medellín',
    home_lat: 6.2442,
    home_lng: -75.5812,
    favorite_causes: ['education', 'environment'],
    digest_opt_in: true,
  })

  const fetched = await getMyProfile(u.client, u.id)
  expect(fetched).toEqual(updated)

  const clearedInput = profileSchema.parse({
    display_name: 'Ana Actualizada',
    locale: 'es',
    home_city: '',
    favorite_causes: ['health'],
    digest_opt_in: false,
  })
  const cleared = await updateMyProfile(
    u.client,
    u.id,
    toProfileUpdate(clearedInput, { city: 'Medellín', lat: 6.2442, lng: -75.5812 }),
  )
  expect(cleared).toEqual({
    display_name: 'Ana Actualizada',
    locale: 'es',
    home_city: null,
    home_lat: null,
    home_lng: null,
    favorite_causes: ['health'],
    digest_opt_in: false,
  })
})

test('RLS prevents reading or modifying another user profile', async () => {
  const owner = await newUser('profile-owner', 'Owner Name')
  const other = await newUser('profile-other', 'Other Name')
  await ensureProfile(owner.client, { id: owner.id, name: 'Owner Name' }, 'es')
  await ensureProfile(other.client, { id: other.id, name: 'Other Name' }, 'es')

  // Other user cannot read owner's profile
  expect(await getMyProfile(other.client, owner.id)).toBeNull()

  // Other user cannot update owner's profile (0 rows updated -> error or unchanged)
  await other.client
    .from('profiles')
    .update({ display_name: 'Hacked', digest_opt_in: true })
    .eq('user_id', owner.id)

  const stillOwner = await getMyProfile(owner.client, owner.id)
  expect(stillOwner?.display_name).toBe('Owner Name')
  expect(stillOwner?.digest_opt_in).toBe(false)
})
