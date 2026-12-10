import { readFileSync } from 'node:fs'

import { afterAll, beforeAll, expect, test } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser } from './helpers'

import { listFavoriteIds, setFavorite } from '@/features/favorites/favorites'

let opp: string

beforeAll(() => {
  const rows = JSON.parse(
    adminSql("select id from public.opportunities where status = 'published' limit 1"),
  ) as { id: string }[]
  opp = rows[0]?.id ?? ''
  if (!opp) throw new Error('needs a seeded published opportunity')
})

afterAll(() => {
  deleteCreatedUsers()
})

test('a user adds and removes a favorite', async () => {
  const u = await newUser('fav')
  await setFavorite(u.client, opp, true)
  expect(await listFavoriteIds(u.client)).toEqual(new Set([opp]))
  await setFavorite(u.client, opp, false)
  expect(await listFavoriteIds(u.client)).toEqual(new Set())
  // Removing what is not there is not an error either.
  await setFavorite(u.client, opp, false)
})

test('adding the same favorite twice is not an error', async () => {
  const u = await newUser('fav2')
  await setFavorite(u.client, opp, true)
  await setFavorite(u.client, opp, true)
  expect(await listFavoriteIds(u.client)).toEqual(new Set([opp]))
})

test('another user cannot see my favorites', async () => {
  const a = await newUser('favA')
  const b = await newUser('favB')
  await setFavorite(a.client, opp, true)
  expect(await listFavoriteIds(b.client)).toEqual(new Set())
  // Nor delete them.
  await b.client.from('favorites').delete().eq('opportunity_id', opp)
  expect(await listFavoriteIds(a.client)).toEqual(new Set([opp]))
})

test('anon cannot read favorites', async () => {
  const { data, error } = await anon().from('favorites').select('opportunity_id')
  expect(data ?? []).toEqual([])
  expect(error?.code).toBe('42501')
})

test('a favorite survives re-running the seed', async () => {
  const u = await newUser('favSeed')
  await setFavorite(u.client, opp, true)
  adminSql(readFileSync('seed/bogota.sql', 'utf8'))
  expect(await listFavoriteIds(u.client)).toEqual(new Set([opp]))
})
