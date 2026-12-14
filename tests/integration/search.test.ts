import { randomUUID } from 'node:crypto'

import { afterAll, beforeAll, expect, test } from 'vitest'

import { adminSql, anon } from './helpers'

// Far from the Bogotá seed, so only this file's rows fall inside the radius.
const C = { lat: 1, lng: 10 }
const KM = 1 / 111.2 // degrees of latitude per km
const city = `Bogotá Prueba ${randomUUID().slice(0, 6)}`
const future = new Date(Date.now() + 7 * 86_400_000).toISOString()
const past = new Date(Date.now() - 7 * 86_400_000).toISOString()

const verified = randomUUID()
const pending = randomUUID()
const ids = {
  near1: randomUUID(),
  near5: randomUUID(),
  far30: randomUUID(),
  draft: randomUUID(),
  unverified: randomUUID(),
  expired: randomUUID(),
  remote: randomUUID(),
  animals: randomUUID(),
  education: randomUUID(),
  educationDraft: randomUUID(),
  educationExpired: randomUUID(),
  educationUnverified: randomUUID(),
  beach: randomUUID(),
}

interface Row {
  id: string
  org: string
  status?: 'draft' | 'published'
  km?: number | null
  starts?: string
  cause?: string
  title?: string
  description?: string
}

function insertOpp({
  id,
  org,
  status = 'published',
  km = 1,
  starts = future,
  cause = 'environment',
  title = `Búsqueda ${id.slice(0, 4)}`,
  description = 'Prueba',
}: Row) {
  const remote = km === null
  const lat = remote ? 'null' : String(C.lat + km * KM)
  const lng = remote ? 'null' : String(C.lng)
  return `insert into public.opportunities (id, org_id, title, description, cause, is_remote, city, lat, lng, schedule_type, duration_hours, status)
    values ('${id}', '${org}', '${title}', '${description}', '${cause}', ${String(remote)}, '${city}', ${lat}, ${lng}, 'one_off', 2, '${status}');
    insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
    values ('${id}', '${starts}', '${starts}'::timestamptz + interval '2 hours', 10);`
}

beforeAll(() => {
  adminSql(`insert into public.organizations (id, name, legal_id, description, city, region, status) values
    ('${verified}', 'Org verificada ${verified.slice(0, 4)}', '1-1', 'x', '${city}', 'Región Prueba', 'verified'),
    ('${pending}', 'Org pendiente ${pending.slice(0, 4)}', '1-2', 'x', '${city}', 'Región Prueba', 'pending');
    ${insertOpp({ id: ids.near1, org: verified, km: 1 })}
    ${insertOpp({ id: ids.near5, org: verified, km: 5 })}
    ${insertOpp({ id: ids.far30, org: verified, km: 30 })}
    ${insertOpp({ id: ids.draft, org: verified, status: 'draft' })}
    ${insertOpp({ id: ids.unverified, org: pending })}
    ${insertOpp({ id: ids.expired, org: verified, starts: past })}
    ${insertOpp({ id: ids.remote, org: verified, km: null })}
    ${insertOpp({ id: ids.animals, org: verified, km: 2, cause: 'animals' })}
    ${insertOpp({ id: ids.education, org: verified, km: 3, title: 'Tutorías de Educación', description: 'Acompaña tareas de matemáticas los sábados.' })}
    ${insertOpp({ id: ids.educationDraft, org: verified, status: 'draft', title: 'Tutorías de Educación' })}
    ${insertOpp({ id: ids.educationExpired, org: verified, starts: past, title: 'Tutorías de Educación' })}
    ${insertOpp({ id: ids.educationUnverified, org: pending, title: 'Tutorías de Educación' })}
    ${insertOpp({ id: ids.beach, org: verified, km: 4, title: 'Limpieza de playas', description: 'Recogemos plástico con vecinos este domingo.' })}`)
})

afterAll(() => {
  adminSql(`delete from public.organizations where id in ('${verified}', '${pending}')`)
})

interface Args {
  p_radius_km?: number
  p_mode?: string
  p_city?: string
  p_cause?: 'animals'
  p_from?: string
  p_to?: string
  p_q?: string
}

async function search(args: Args = {}) {
  const { data, error } = await anon().rpc('search_opportunities', {
    p_lat: C.lat,
    p_lng: C.lng,
    p_radius_km: 10,
    ...args,
  })
  if (error) throw new Error(JSON.stringify(error))
  return data
}

const idsOf = (rows: { id: string }[]) => rows.map((r) => r.id)
// Seeded remote rows ignore the radius; keep only this file's rows.
const ours = (rows: { id: string }[]) =>
  idsOf(rows).filter((id) => (Object.values(ids) as string[]).includes(id))

test('returns nearby published opportunities ordered by distance', async () => {
  const rows = (await search()).filter((r) => r.id === ids.near1 || r.id === ids.near5)
  expect(idsOf(rows)).toEqual([ids.near1, ids.near5])
  expect(rows[0]?.distance_km).toBeCloseTo(1, 0)
  expect(rows[1]?.distance_km).toBeCloseTo(5, 0)
  expect(rows[0]?.org_name).toContain('Org verificada')
})

test('excludes opportunities outside the radius', async () => {
  expect(idsOf(await search())).not.toContain(ids.far30)
  expect(idsOf(await search({ p_radius_km: 40 }))).toContain(ids.far30)
})

test('excludes drafts and opportunities of unverified organizations', async () => {
  const found = idsOf(await search())
  expect(found).not.toContain(ids.draft)
  expect(found).not.toContain(ids.unverified)
})

test('excludes opportunities whose sessions are all in the past', async () => {
  expect(idsOf(await search())).not.toContain(ids.expired)
  // A "from" date in the past never brings back past sessions.
  expect(idsOf(await search({ p_from: '2020-01-01T00:00:00-05:00' }))).not.toContain(ids.expired)
})

test('remote: included with any regardless of radius, excluded with onsite, alone with remote', async () => {
  const any = await search({ p_radius_km: 1 })
  expect(idsOf(any)).toContain(ids.remote)
  expect(any.find((r) => r.id === ids.remote)?.distance_km).toBeNull()
  expect(idsOf(any).indexOf(ids.remote)).toBeGreaterThan(idsOf(any).indexOf(ids.near1))
  expect(idsOf(await search({ p_mode: 'onsite' }))).not.toContain(ids.remote)
  const remoteOnly = await search({ p_mode: 'remote' })
  expect(idsOf(remoteOnly)).toContain(ids.remote)
  expect(remoteOnly.every((r) => r.is_remote)).toBe(true)
  expect(idsOf(await search({ p_mode: 'nonsense' }))).toContain(ids.near1)
})

test('matches city ignoring accents and case', async () => {
  const found = idsOf(await search({ p_city: city.toUpperCase().replace('Á', 'A') }))
  expect(found).toContain(ids.near1)
  expect(idsOf(await search({ p_city: 'Otra ciudad' }))).not.toContain(ids.near1)
})

test('filters by cause and by date window', async () => {
  const animals = await search({ p_cause: 'animals' })
  expect(idsOf(animals)).toContain(ids.animals)
  expect(idsOf(animals)).not.toContain(ids.near1)
  const before = new Date(Date.now() + 86_400_000).toISOString()
  expect(idsOf(await search({ p_to: before }))).not.toContain(ids.near1)
  const later = new Date(Date.now() + 14 * 86_400_000).toISOString()
  expect(idsOf(await search({ p_from: later }))).not.toContain(ids.near1)
  const row = (await search()).find((r) => r.id === ids.near1)
  expect(new Date(row?.next_session_at ?? 0).toISOString()).toBe(future)
})

test('keywords match title and description ignoring accents, case and a one-letter typo', async () => {
  expect(idsOf(await search({ p_q: 'educacion' }))).toContain(ids.education)
  expect(idsOf(await search({ p_q: 'EDUCASION' }))).toContain(ids.education)
  expect(idsOf(await search({ p_q: 'matematicas' }))).toContain(ids.education)
  expect(ours(await search({ p_q: 'perros' }))).toEqual([])
})

test('a sentence matches when any of its words does, combined with the other filters', async () => {
  expect(ours(await search({ p_q: 'quiero ayudar con educación' }))).toEqual([ids.education])
  expect(ours(await search({ p_q: 'educación', p_cause: 'animals' }))).toEqual([])
  expect(idsOf(await search({ p_q: '  ' }))).toContain(ids.near1)
})

test('common words like "con" or "este" do not match on their own', async () => {
  expect(ours(await search({ p_q: 'algo con animales este sábado' }))).not.toContain(ids.beach)
  expect(ours(await search({ p_q: 'playas' }))).toEqual([ids.beach])
})

test('keywords never bring back drafts, unverified organizations or past sessions', async () => {
  expect(ours(await search({ p_q: 'educación', p_radius_km: 100 }))).toEqual([ids.education])
})

test('opportunity_places counts only searchable opportunities', async () => {
  const { data, error } = await anon().rpc('opportunity_places')
  if (error) throw new Error(JSON.stringify(error))
  // near1, near5, far30, remote, animals, education, beach: drafts, unverified and expired don't count.
  expect(data.find((p) => p.city === city)?.total).toBe(7)
})
