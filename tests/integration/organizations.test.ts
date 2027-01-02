import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser } from './helpers'

import { getMyOrganization } from '@/features/organizations/get-my-organization'

const org = (name: string) => ({
  name,
  legal_id: '900123456-7',
  description: 'Organización de prueba',
  city: 'Bogotá',
  region: 'Bogotá D.C.',
})
const contact = { contact_role: 'Coordinación', contact_phone: '+57 300 555 0100' }

let owner: Awaited<ReturnType<typeof newUser>>
let admin: Awaited<ReturnType<typeof newUser>>
let other: Awaited<ReturnType<typeof newUser>>
let orgId: string

beforeAll(async () => {
  owner = await newUser('owner')
  admin = await newUser('admin')
  other = await newUser('other')
  adminSql(
    `insert into public.profiles (user_id, is_admin) values ('${admin.id}', true)
     on conflict (user_id) do update set is_admin = true`,
  )
  const { data, error } = await owner.client
    .from('organizations')
    .insert({ ...org('Org dueño'), ...contact })
    .select('id')
    .single()
  if (error) throw new Error(JSON.stringify(error))
  orgId = data.id
})

afterAll(() => {
  try {
    if (orgId) adminSql(`delete from public.organizations where id = '${orgId}'`)
  } finally {
    deleteCreatedUsers()
  }
})

describe('organization registration', () => {
  test('registering an organization makes the caller its owner member', async () => {
    const { data } = await owner.client.from('org_members').select('org_id, role')
    expect(data).toEqual([{ org_id: orgId, role: 'owner' }])
  })

  test('a user cannot own two organizations', async () => {
    const { error } = await owner.client.from('organizations').insert(org('Segunda'))
    // The Data API reports Postgres 23505 (unique_violation) as WRITE_CONFLICT.
    expect(error?.code).toBe('WRITE_CONFLICT')
    const { data } = await owner.client
      .from('organizations')
      .select('id')
      .eq('owner_user_id', owner.id)
    expect(data).toHaveLength(1)
  })

  test('clients cannot insert org_members', async () => {
    const { error } = await owner.client
      .from('org_members')
      .insert({ org_id: orgId, role: 'owner' })
    expect(error?.code).toBe('42501')
  })
})

describe('admin review', () => {
  test('pending_organizations is empty for non-admins', async () => {
    const { error } = await owner.client.rpc('pending_organizations')
    expect(error?.code).toBe('42501')
  })

  test('admins list pending organizations', async () => {
    const { data, error } = await admin.client.rpc('pending_organizations')
    expect(error).toBeNull()
    expect(data?.find((o) => o.id === orgId)?.legal_id).toBe('900123456-7')
  })

  test('only admins see who registered it and since when they have an account', async () => {
    for (const client of [anon(), other.client, owner.client])
      expect((await client.rpc('pending_organizations')).error?.code).toBe('42501')

    const { data } = await admin.client.rpc('pending_organizations')
    const pending = data?.find((o) => o.id === orgId)
    expect(pending).toMatchObject({
      account_name: 'Test owner',
      account_email: owner.email,
      // First time in review: no decision yet.
      decided_at: null,
      ...contact,
    })
    const age =
      Date.parse(String(pending?.created_at)) - Date.parse(String(pending?.account_created_at))
    expect(age).toBeGreaterThanOrEqual(0)
    expect(age).toBeLessThan(600_000)
  })

  test('only admins get the NIT and website of every organization, to spot duplicates', async () => {
    for (const client of [anon(), other.client, owner.client])
      expect((await client.rpc('admin_known_organizations')).error?.code).toBe('42501')

    const { data, error } = await admin.client.rpc('admin_known_organizations')
    expect(error).toBeNull()
    expect(data?.find((o) => o.id === orgId)).toEqual({
      id: orgId,
      name: 'Org dueño',
      legal_id: '900123456-7',
      website: null,
      status: 'pending',
      has_owner: true,
    })
  })

  test('rejecting requires a reason', async () => {
    const { error } = await admin.client.rpc('admin_decide_organization', {
      p_org_id: orgId,
      p_decision: 'rejected',
      p_reason: '',
    })
    expect(error?.code).toBe('22023')
  })

  test('an owner can resubmit only a rejected organization', async () => {
    const resubmit = {
      p_org_id: orgId,
      p_name: 'Org corregida',
      p_legal_id: '900123456-8',
      p_website: 'https://example.org',
      p_socials: {},
      p_description: 'Corregida',
      p_city: 'Bogotá',
      p_region: 'Bogotá D.C.',
    }
    const early = await owner.client.rpc('resubmit_organization', resubmit)
    expect(early.error?.code).toBe('42501')

    const reject = await admin.client.rpc('admin_decide_organization', {
      p_org_id: orgId,
      p_decision: 'rejected',
      p_reason: 'Falta el NIT',
    })
    expect(reject.error).toBeNull()

    const other = await admin.client.rpc('resubmit_organization', resubmit)
    expect(other.error?.code).toBe('42501')

    const ok = await owner.client.rpc('resubmit_organization', {
      ...resubmit,
      p_contact_phone: '601 555 0199',
    })
    expect(ok.error).toBeNull()
    const { data } = await owner.client
      .from('organizations')
      .select('name, status, rejection_reason')
      .eq('id', orgId)
      .single()
    expect(data).toEqual({ name: 'Org corregida', status: 'pending', rejection_reason: null })
    // The admin is told that it came back after a rejection.
    const pending = await admin.client.rpc('pending_organizations')
    const again = pending.data?.find((o) => o.id === orgId)
    expect(again?.decided_at).not.toBeNull()
    // What the previous version of the form does not send stays as it was.
    expect(again).toMatchObject({ contact_role: 'Coordinación', contact_phone: '601 555 0199' })
  })

  test('only admins decide organizations', async () => {
    const own = await owner.client.rpc('admin_decide_organization', {
      p_org_id: orgId,
      p_decision: 'verified',
    })
    expect(own.error?.code).toBe('42501')

    const ok = await admin.client.rpc('admin_decide_organization', {
      p_org_id: orgId,
      p_decision: 'verified',
    })
    expect(ok.error).toBeNull()
    const { data } = await owner.client
      .from('organizations')
      .select('status, verified_at, rejection_reason')
      .eq('id', orgId)
      .single()
    expect(data?.status).toBe('verified')
    expect(data?.verified_at).not.toBeNull()
    expect(data?.rejection_reason).toBeNull()
  })

  test('admins decide only pending organizations', async () => {
    const { error } = await admin.client.rpc('admin_decide_organization', {
      p_org_id: orgId,
      p_decision: 'rejected',
      p_reason: 'Ya estaba verificada',
    })
    expect(error).not.toBeNull()
    const { data } = await owner.client
      .from('organizations')
      .select('status, rejection_reason')
      .eq('id', orgId)
      .single()
    expect(data).toEqual({ status: 'verified', rejection_reason: null })
  })
})

// Runs last: the organization above is verified by now, so anyone can read its public data.
describe('the NIT', () => {
  test('nobody reads or filters by it through the table, not even its own administrator', async () => {
    for (const client of [anon(), other.client, admin.client, owner.client]) {
      const open = await client.from('organizations').select('name').eq('id', orgId)
      expect(open.data).toEqual([{ name: 'Org corregida' }])

      const read = await client.from('organizations').select('legal_id').eq('id', orgId)
      expect(read.error?.code).toBe('42501')
      const filter = await client.from('organizations').select('id').eq('legal_id', '900123456-8')
      expect(filter.error?.code).toBe('42501')
      const embedded = await client.from('opportunities').select('organizations(legal_id)')
      expect(embedded.error?.code).toBe('42501')
    }
  })

  test('its administrator still gets it with their organization, and nobody else does', async () => {
    expect(await getMyOrganization(owner.client)).toMatchObject({
      id: orgId,
      legal_id: '900123456-8',
    })
    expect(await getMyOrganization(admin.client)).toBeNull()
    expect((await anon().rpc('my_organization')).error?.code).toBe('42501')
  })
})

// Nullable: the organizations registered before they were asked for have neither.
describe('the role and phone of whoever registered it', () => {
  test('nobody reads them through the table, whoever they are', async () => {
    for (const client of [anon(), other.client, admin.client, owner.client])
      for (const column of ['contact_role', 'contact_phone'] as const) {
        const read = await client.from('organizations').select(column).eq('id', orgId)
        expect(read.error?.code).toBe('42501')
        const filter = await client.from('organizations').select('id').not(column, 'is', null)
        expect(filter.error?.code).toBe('42501')
      }
  })

  test('its administrator gets them with their organization, and nobody else does', async () => {
    expect(await getMyOrganization(owner.client)).toMatchObject({
      contact_role: 'Coordinación',
      contact_phone: '601 555 0199',
    })
    expect(await getMyOrganization(other.client)).toBeNull()
    expect((await anon().rpc('my_organization')).error?.code).toBe('42501')
  })

  test('an organization without them can be registered and reviewed, and a bad phone cannot', async () => {
    for (const contact_phone of ['llámame', '((((((()']) {
      const bad = await other.client
        .from('organizations')
        .insert({ ...org('Mal teléfono'), contact_phone })
      expect(bad.error).not.toBeNull()
    }

    const { data, error } = await other.client
      .from('organizations')
      .insert(org('Org anterior'))
      .select('id')
      .single()
    expect(error).toBeNull()
    const pending = await admin.client.rpc('pending_organizations')
    expect(pending.data?.find((o) => o.id === data?.id)).toMatchObject({
      contact_role: null,
      contact_phone: null,
    })
    const approve = await admin.client.rpc('admin_decide_organization', {
      p_org_id: String(data?.id),
      p_decision: 'verified',
    })
    expect(approve.error).toBeNull()
  })
})
