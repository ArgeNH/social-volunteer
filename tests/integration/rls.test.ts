import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser, type Client } from './helpers'

const org = (name: string) => ({
  name,
  legal_id: '900123456-7',
  description: 'Organización de prueba',
  city: 'Bogotá',
  region: 'Bogotá D.C.',
})

const opp = (org_id: string, status: 'draft' | 'published') => ({
  org_id,
  title: 'Siembra de prueba',
  description: 'Prueba',
  cause: 'environment' as const,
  is_remote: true,
  schedule_type: 'one_off' as const,
  duration_hours: 3,
  status,
})

async function createOrg(c: Client, name: string): Promise<string> {
  const { data, error } = await c.from('organizations').insert(org(name)).select('id').single()
  if (error) throw new Error(JSON.stringify(error))
  return data.id
}

let A: Awaited<ReturnType<typeof newUser>>
let B: Awaited<ReturnType<typeof newUser>>
let orgA: string
let orgB: string
let oppB: string

beforeAll(async () => {
  A = await newUser('a')
  B = await newUser('b')
  orgA = await createOrg(A.client, 'Org A')
  orgB = await createOrg(B.client, 'Org B')
  const { data, error } = await B.client
    .from('opportunities')
    .insert(opp(orgB, 'draft'))
    .select('id')
    .single()
  if (error) throw new Error(JSON.stringify(error))
  oppB = data.id
})

afterAll(() => {
  try {
    const ids = [orgA, orgB].filter(Boolean).map((id) => `'${id}'`)
    if (ids.length) adminSql(`delete from public.organizations where id in (${ids.join(',')})`)
  } finally {
    deleteCreatedUsers()
  }
})

describe('organizations', () => {
  test('anon cannot read pending organizations', async () => {
    const { data } = await anon().from('organizations').select('id').eq('id', orgA)
    expect(data).toHaveLength(0)
  })

  test('owner can read own pending organization', async () => {
    const { data } = await A.client.from('organizations').select('id').eq('id', orgA)
    expect(data).toHaveLength(1)
  })

  test('user cannot set own organization to verified', async () => {
    const { error } = await A.client
      .from('organizations')
      .update({ status: 'verified' })
      .eq('id', orgA)
    expect(error?.code).toBe('42501')
  })
})

describe('opportunities', () => {
  test('pending org cannot publish', async () => {
    const bad = await A.client.from('opportunities').insert(opp(orgA, 'published')).select('id')
    expect(bad.error).not.toBeNull()
    const ok = await A.client.from('opportunities').insert(opp(orgA, 'draft')).select('id')
    expect(ok.error).toBeNull()
  })

  test("member of A cannot edit B's opportunity", async () => {
    const { data } = await A.client
      .from('opportunities')
      .update({ title: 'x' })
      .eq('id', oppB)
      .select()
    expect(data ?? []).toEqual([])
    const row = adminSql(`select title from public.opportunities where id = '${oppB}'`)
    expect(row).not.toContain('"x"')
  })

  test('anon reads published opportunities of verified orgs only', async () => {
    adminSql(`update public.organizations set status = 'verified' where id = '${orgA}'`)
    const pub = await A.client
      .from('opportunities')
      .insert(opp(orgA, 'published'))
      .select('id')
      .single()
    expect(pub.error).toBeNull()
    const { data } = await anon().from('opportunities').select('id').in('org_id', [orgA, orgB])
    expect(data?.map((r) => r.id)).toEqual([pub.data?.id])
  })
})

describe('verification', () => {
  test('verified org owner cannot change name or legal_id', async () => {
    adminSql(`update public.organizations set status = 'verified' where id = '${orgA}'`)
    const legal = await A.client.from('organizations').update({ legal_id: '1' }).eq('id', orgA)
    expect(legal.error?.code).toBe('42501')
    const name = await A.client.from('organizations').update({ name: 'Otra' }).eq('id', orgA)
    expect(name.error?.code).toBe('42501')
  })

  test('its owner edits the public data, and stays verified; nobody else can', async () => {
    const edit = { description: 'Nueva', website: null, socials: {}, city: 'Cali', region: 'Valle' }
    const update = (client: typeof A.client) =>
      client.from('organizations').update(edit).eq('id', orgA).select('id')
    expect((await update(B.client)).data ?? []).toEqual([])
    expect((await update(anon())).data ?? []).toEqual([])
    const read = () => A.client.from('organizations').select('city, status').eq('id', orgA).single()
    expect((await read()).data?.city).not.toBe('Cali')

    expect((await update(A.client)).data).toEqual([{ id: orgA }])
    expect((await read()).data).toEqual({ city: 'Cali', status: 'verified' })
  })
})

describe('profiles', () => {
  test('profiles are private', async () => {
    const ins = await A.client.from('profiles').insert({ display_name: 'A' })
    expect(ins.error).toBeNull()
    const { data } = await B.client.from('profiles').select('user_id')
    expect(data).toHaveLength(0)
  })
})
