import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminSql, deleteCreatedUsers, newUser } from './helpers'

const org = (name: string) => ({
  name,
  legal_id: '900123456-7',
  description: 'Organización de prueba',
  city: 'Bogotá',
  region: 'Bogotá D.C.',
})

let owner: Awaited<ReturnType<typeof newUser>>
let admin: Awaited<ReturnType<typeof newUser>>
let orgId: string

beforeAll(async () => {
  owner = await newUser('owner')
  admin = await newUser('admin')
  adminSql(
    `insert into public.profiles (user_id, is_admin) values ('${admin.id}', true)
     on conflict (user_id) do update set is_admin = true`,
  )
  const { data, error } = await owner.client
    .from('organizations')
    .insert(org('Org dueño'))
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
    expect(data?.map((o) => o.id)).toContain(orgId)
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

    const ok = await owner.client.rpc('resubmit_organization', resubmit)
    expect(ok.error).toBeNull()
    const { data } = await owner.client
      .from('organizations')
      .select('name, status, rejection_reason')
      .eq('id', orgId)
      .single()
    expect(data).toEqual({ name: 'Org corregida', status: 'pending', rejection_reason: null })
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
