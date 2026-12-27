import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser } from './helpers'

type User = Awaited<ReturnType<typeof newUser>>

let owner: User
let admin: User
let orgId: string

function one(sql: string): string {
  const row = (JSON.parse(adminSql(sql)) as Record<string, string>[])[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

// A published remote opportunity with a session next week, so search returns it.
function makeOpportunity(title: string): string {
  return one(
    `with o as (
       insert into public.opportunities
         (org_id, title, description, cause, is_remote, schedule_type, duration_hours, status)
       values ('${orgId}', '${title}', 'Prueba de reportes', 'environment', true, 'one_off', 2, 'published')
       returning id)
     insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
     select id, now() + interval '7 days', now() + interval '7 days 2 hours', 5 from o
     returning opportunity_id`,
  )
}

function report(u: User, targetId: string, reason = 'scam', details?: string) {
  return u.client.from('reports').insert({
    target_type: 'opportunity',
    target_id: targetId,
    reporter_id: u.id,
    reason,
    ...(details === undefined ? {} : { details }),
  } as never)
}

beforeAll(async () => {
  owner = await newUser('repowner')
  admin = await newUser('repadmin')
  adminSql(
    `insert into public.profiles (user_id, is_admin) values ('${admin.id}', true)
     on conflict (user_id) do update set is_admin = true`,
  )
  orgId = one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status, verified_at)
     values ('${owner.id}', 'Org reportes', '900123456-7', 'Prueba', 'Bogotá', 'Bogotá D.C.', 'verified', now())
     returning id`,
  )
})

afterAll(() => {
  try {
    adminSql(
      `delete from public.reports where reporter_id in (select id from auth."user" where email like 'rls-rep%');
       delete from public.organizations where id = '${orgId}'`,
    )
  } finally {
    deleteCreatedUsers()
  }
})

describe('reports', () => {
  test('a signed-in user reports an opportunity once; a second report is rejected', async () => {
    const opp = makeOpportunity('Reporte único')
    const u = await newUser('repuser')
    expect((await report(u, opp)).error).toBeNull()
    expect((await report(u, opp, 'false_info')).error).not.toBeNull()
  })

  test('"other" requires details', async () => {
    const opp = makeOpportunity('Reporte otro')
    const u = await newUser('repother')
    expect((await report(u, opp, 'other')).error).not.toBeNull()
    expect((await report(u, opp, 'other', '   ')).error).not.toBeNull()
    expect((await report(u, opp, 'other', 'Pide dinero por adelantado')).error).toBeNull()
  })

  test('anonymous visitors cannot report, nor report as someone else', async () => {
    const opp = makeOpportunity('Reporte anónimo')
    const u = await newUser('repanon')
    const { error } = await anon()
      .from('reports')
      .insert({ target_type: 'opportunity', target_id: opp, reporter_id: u.id, reason: 'scam' })
    expect(error).not.toBeNull()
    const other = await newUser('repimpostor')
    const { error: e2 } = await other.client
      .from('reports')
      .insert({ target_type: 'opportunity', target_id: opp, reporter_id: u.id, reason: 'scam' })
    expect(e2).not.toBeNull()
  })

  test('only admins see the queue, grouped by target with count and reasons', async () => {
    const opp = makeOpportunity('Reporte agrupado')
    const a = await newUser('repga')
    const b = await newUser('repgb')
    await report(a, opp, 'scam')
    await report(b, opp, 'other', 'Raro')

    expect((await owner.client.rpc('admin_open_reports')).error).not.toBeNull()
    const { data, error } = await admin.client.rpc('admin_open_reports')
    expect(error).toBeNull()
    const row = data?.find((r) => r.target_id === opp)
    expect(row).toMatchObject({ target_type: 'opportunity', title: 'Reporte agrupado', count: 2 })
    expect([...(row?.reasons ?? [])].sort()).toEqual(['other', 'scam'])
    expect(row?.details).toEqual(['Raro'])
  })

  test('dismiss resolves every open report of the target and leaves it public', async () => {
    const opp = makeOpportunity('Reporte descartado')
    await report(await newUser('repda'), opp)
    await report(await newUser('repdb'), opp)

    const resolve = { p_target_type: 'opportunity', p_target_id: opp, p_action: 'dismiss' } as const
    expect((await owner.client.rpc('admin_resolve_reports', resolve)).error).not.toBeNull()
    expect((await admin.client.rpc('admin_resolve_reports', resolve)).error).toBeNull()

    const { data } = await admin.client.rpc('admin_open_reports')
    expect(data?.some((r) => r.target_id === opp)).toBe(false)
    expect(
      Number(
        one(
          `select count(*) from public.reports where target_id = '${opp}' and status = 'dismissed'`,
        ),
      ),
    ).toBe(2)
    const { data: visible } = await anon().from('opportunities').select('id').eq('id', opp)
    expect(visible).toHaveLength(1)
  })

  test('hide resolves the reports, closes and locks the opportunity and removes it from public reads', async () => {
    const opp = makeOpportunity('Reporte oculto')
    await report(await newUser('repha'), opp)
    await report(await newUser('rephb'), opp)

    const { error } = await admin.client.rpc('admin_resolve_reports', {
      p_target_type: 'opportunity',
      p_target_id: opp,
      p_action: 'hide',
    })
    expect(error).toBeNull()
    expect(
      Number(
        one(
          `select count(*) from public.reports where target_id = '${opp}' and status = 'actioned'`,
        ),
      ),
    ).toBe(2)

    // The organization still sees it, closed and marked hidden.
    const { data: mine } = await owner.client
      .from('opportunities')
      .select('status, hidden_at')
      .eq('id', opp)
      .single()
    expect(mine?.status).toBe('closed')
    expect(mine?.hidden_at).not.toBeNull()

    // ...but cannot republish it or reopen it as a draft.
    for (const status of ['published', 'draft'] as const) {
      const { data: updated } = await owner.client
        .from('opportunities')
        .update({ status })
        .eq('id', opp)
        .select('id')
      expect(updated ?? []).toHaveLength(0)
    }
    expect(one(`select status from public.opportunities where id = '${opp}'`)).toBe('closed')

    const { data: visible } = await anon().from('opportunities').select('id').eq('id', opp)
    expect(visible).toHaveLength(0)
    const { data: found } = await anon().rpc('search_opportunities', { p_q: 'Reporte oculto' })
    expect(found?.some((r) => r.id === opp)).toBe(false)
  })
})
