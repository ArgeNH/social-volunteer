import { randomUUID } from 'node:crypto'

import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser } from './helpers'

interface ImpactCauseRow {
  cause: string
  published_opportunities: number
  confirmed_hours: number
}

interface ImpactCityRow {
  city: string | null
  is_remote: boolean
  published_opportunities: number
  confirmed_hours: number
}

interface ImpactSummaryPayload {
  confirmed_hours: number
  active_volunteers: number
  verified_organizations: number
  published_opportunities: number
  by_cause: ImpactCauseRow[]
  by_city: ImpactCityRow[]
}

type User = Awaited<ReturnType<typeof newUser>>

const TEST_CITY = `ImpactCity-${randomUUID().slice(0, 8)}`
const UNCLAIMED_CITY = `UnclaimedCity-${randomUUID().slice(0, 8)}`
const HIDDEN_CITY = `HiddenCity-${randomUUID().slice(0, 8)}`
const SAMPLE_CITY = `SampleCity-${randomUUID().slice(0, 8)}`

const orgIds: string[] = []
let owner: User
let viewer: User
let baseline: ImpactSummaryPayload

function one(sql: string): string {
  const row = (JSON.parse(adminSql(sql)) as Record<string, string>[])[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

async function fetchSummary(client: ReturnType<typeof anon>): Promise<ImpactSummaryPayload> {
  const res = await client.rpc('impact_summary')
  expect(res.error).toBeNull()
  expect(res.data).not.toBeNull()
  return res.data as unknown as ImpactSummaryPayload
}

function makeOrg(opts: {
  ownerId: string | null
  name: string
  status: 'verified' | 'pending' | 'rejected'
  isSample: boolean
}): string {
  const ownerSql = opts.ownerId ? `'${opts.ownerId}'` : 'null'
  const verifiedAt = opts.status === 'verified' ? 'now()' : 'null'
  const id = one(
    `insert into public.organizations
       (owner_user_id, name, legal_id, description, city, region, status, verified_at, is_sample)
     values
       (${ownerSql}, '${opts.name}', '900123456-7', 'Prueba impacto', '${TEST_CITY}', 'Cundinamarca',
        '${opts.status}', ${verifiedAt}, ${String(opts.isSample)})
     returning id`,
  )
  orgIds.push(id)
  return id
}

function makeOpp(opts: {
  orgId: string
  title: string
  cause: string
  isRemote: boolean
  city: string | null
  status: 'published' | 'draft' | 'closed'
  isSample?: boolean
  hidden?: boolean
  sourceUrl?: string | null
}): string {
  const citySql = opts.city ? `'${opts.city}'` : 'null'
  const hiddenSql = opts.hidden ? 'now()' : 'null'
  const sourceSql = opts.sourceUrl ? `'${opts.sourceUrl}'` : 'null'
  const latSql = opts.isRemote ? 'null' : '4.6097'
  const lngSql = opts.isRemote ? 'null' : '-74.0817'
  return one(
    `insert into public.opportunities
       (org_id, title, description, cause, is_remote, city, region, lat, lng,
        schedule_type, duration_hours, auto_approve, status, is_sample, hidden_at, source_url, reviewed_on)
     values
       ('${opts.orgId}', '${opts.title}', 'Prueba impacto', '${opts.cause}', ${String(opts.isRemote)},
        ${citySql}, 'Cundinamarca', ${latSql}, ${lngSql},
        'one_off', 3, true, '${opts.status}', ${String(opts.isSample ?? false)}, ${hiddenSql}, ${sourceSql}, now()::date)
     returning id`,
  )
}

function makeEndedSession(oppId: string): string {
  return one(
    `insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
     values ('${oppId}', now() - interval '2 days', now() - interval '1 day', 10)
     returning id`,
  )
}

function makeApplication(opts: {
  sessionId: string
  volunteerId: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  hours?: number | null
  confirmed?: boolean
}): string {
  const hoursSql = opts.hours === undefined || opts.hours === null ? 'null' : String(opts.hours)
  const confirmedSql = opts.confirmed ? 'now()' : 'null'
  return one(
    `insert into public.applications (session_id, volunteer_id, status, hours, hours_confirmed_at)
     values ('${opts.sessionId}', '${opts.volunteerId}', '${opts.status}', ${hoursSql}, ${confirmedSql})
     returning id`,
  )
}

beforeAll(async () => {
  owner = await newUser('impactowner')
  viewer = await newUser('impactviewer')
  baseline = await fetchSummary(anon())

  const volActive = await newUser('impactvolA')
  const volZero = await newUser('impactvolB')
  const volUnconfirmed = await newUser('impactvolC')
  const volExcludedOnly = await newUser('impactvolD')

  // 1. Verified non-sample org (should count: +1 verified org)
  const verifiedOrg = makeOrg({
    ownerId: owner.id,
    name: 'Org Impacto Real',
    status: 'verified',
    isSample: false,
  })
  // 2. Sample verified org (excluded)
  const sampleOrg = makeOrg({
    ownerId: null,
    name: 'Org Impacto Ejemplo',
    status: 'verified',
    isSample: true,
  })
  // 3. Pending real org (excluded)
  const pendingOrg = makeOrg({
    ownerId: (await newUser('impactpending')).id,
    name: 'Org Impacto Pendiente',
    status: 'pending',
    isSample: false,
  })

  // 4. Unclaimed real org: not counted as verified, but its Public Call is (+1 published)
  const unclaimedOrg = makeOrg({
    ownerId: null,
    name: 'Org Impacto Sin Administrador',
    status: 'verified',
    isSample: false,
  })
  makeOpp({
    orgId: unclaimedOrg,
    title: 'Convocatoria pública sin administrador',
    cause: 'hunger_poverty',
    isRemote: false,
    city: UNCLAIMED_CITY,
    status: 'published',
    sourceUrl: 'https://org.example/convocatoria-sin-administrador',
  })

  // Published on-site real Opportunity (+1 published, environment, TEST_CITY)
  const realOnsiteOpp = makeOpp({
    orgId: verifiedOrg,
    title: 'Jornada real presencial',
    cause: 'environment',
    isRemote: false,
    city: TEST_CITY,
    status: 'published',
  })
  // Published Public Call remote Opportunity (+1 published, education, remote)
  makeOpp({
    orgId: verifiedOrg,
    title: 'Convocatoria pública remota',
    cause: 'education',
    isRemote: true,
    city: TEST_CITY, // even if a city is stored, remote rows must group under Remoto
    status: 'published',
    sourceUrl: 'https://org.example/convocatoria-impacto',
  })
  // Closed real Opportunity (not in published_opportunities, but confirmed hours still count)
  const closedRealOpp = makeOpp({
    orgId: verifiedOrg,
    title: 'Jornada cerrada real',
    cause: 'environment',
    isRemote: false,
    city: TEST_CITY,
    status: 'closed',
  })
  // Draft real Opportunity (excluded)
  makeOpp({
    orgId: verifiedOrg,
    title: 'Borrador real',
    cause: 'health',
    isRemote: false,
    city: TEST_CITY,
    status: 'draft',
  })
  // Sample Opportunity on verified org (excluded even with confirmed hours)
  const sampleOpp = makeOpp({
    orgId: verifiedOrg,
    title: 'Voluntariado de ejemplo',
    cause: 'animals',
    isRemote: false,
    city: SAMPLE_CITY,
    status: 'published',
    isSample: true,
  })
  // Hidden Opportunity on verified org (excluded even with confirmed hours)
  const hiddenOpp = makeOpp({
    orgId: verifiedOrg,
    title: 'Voluntariado oculto',
    cause: 'animals',
    isRemote: false,
    city: HIDDEN_CITY,
    status: 'closed',
    hidden: true,
  })
  // Opportunity on sample org (excluded)
  makeOpp({
    orgId: sampleOrg,
    title: 'Voluntariado en org de ejemplo',
    cause: 'animals',
    isRemote: false,
    city: SAMPLE_CITY,
    status: 'published',
  })
  // Opportunity on pending org (excluded)
  makeOpp({
    orgId: pendingOrg,
    title: 'Voluntariado en org pendiente',
    cause: 'animals',
    isRemote: false,
    city: SAMPLE_CITY,
    status: 'published',
  })

  // Sessions & applications
  const sReal1 = makeEndedSession(realOnsiteOpp)
  const sReal2 = makeEndedSession(closedRealOpp)
  const sSample = makeEndedSession(sampleOpp)
  const sHidden = makeEndedSession(hiddenOpp)

  // volActive: 2.5h + 1.5h = 4.0h across 2 sessions -> 1 unique active volunteer, +4.0 hours
  makeApplication({
    sessionId: sReal1,
    volunteerId: volActive.id,
    status: 'approved',
    hours: 2.5,
    confirmed: true,
  })
  makeApplication({
    sessionId: sReal2,
    volunteerId: volActive.id,
    status: 'approved',
    hours: 1.5,
    confirmed: true,
  })
  // volZero: confirmed 0 hours -> NOT an active volunteer
  makeApplication({
    sessionId: sReal1,
    volunteerId: volZero.id,
    status: 'approved',
    hours: 0,
    confirmed: true,
  })
  // volUnconfirmed: pending / rejected / unconfirmed approved -> NOT an active volunteer
  makeApplication({
    sessionId: sReal1,
    volunteerId: volUnconfirmed.id,
    status: 'pending',
  })
  makeApplication({
    sessionId: sReal2,
    volunteerId: volUnconfirmed.id,
    status: 'rejected',
  })
  // volExcludedOnly: confirmed hours only on sample + hidden opportunities -> excluded
  makeApplication({
    sessionId: sSample,
    volunteerId: volExcludedOnly.id,
    status: 'approved',
    hours: 5,
    confirmed: true,
  })
  makeApplication({
    sessionId: sHidden,
    volunteerId: volExcludedOnly.id,
    status: 'approved',
    hours: 4,
    confirmed: true,
  })
})

afterAll(() => {
  try {
    for (const id of orgIds) {
      adminSql(
        `delete from public.applications where session_id in (
           select s.id from public.opportunity_sessions s
           join public.opportunities o on o.id = s.opportunity_id where o.org_id = '${id}');
         delete from public.organizations where id = '${id}'`,
      )
    }
  } finally {
    deleteCreatedUsers()
  }
})

describe('impact_summary RPC', () => {
  test('anon and authenticated receive identical aggregates with no personal identifiers', async () => {
    const anonSummary = await fetchSummary(anon())
    const authSummary = await fetchSummary(viewer.client)

    expect(anonSummary).toEqual(authSummary)

    const serialized = JSON.stringify(anonSummary)
    expect(serialized).not.toContain(owner.email)
    expect(serialized).not.toContain(owner.id)
    expect(serialized).not.toContain(viewer.email)
    expect(serialized).not.toContain(viewer.id)
  })

  test('counts exact totals excluding sample, hidden, pending, zero-hour, and unconfirmed records while including Public Calls', async () => {
    const after = await fetchSummary(anon())

    expect(after.verified_organizations - baseline.verified_organizations).toBe(1)
    expect(after.published_opportunities - baseline.published_opportunities).toBe(3)
    expect(after.active_volunteers - baseline.active_volunteers).toBe(1)
    expect(after.confirmed_hours - baseline.confirmed_hours).toBeCloseTo(4, 5)
  })

  test('counts an organization as verified only once it has an administrator', async () => {
    const before = await fetchSummary(anon())
    const orgId = makeOrg({
      ownerId: null,
      name: 'Org Impacto Por Administrar',
      status: 'verified',
      isSample: false,
    })
    const unclaimed = await fetchSummary(anon())
    expect(unclaimed.verified_organizations).toBe(before.verified_organizations)

    adminSql(`update public.organizations set owner_user_id = '${viewer.id}' where id = '${orgId}'`)
    const claimed = await fetchSummary(anon())
    expect(claimed.verified_organizations - before.verified_organizations).toBe(1)
  })

  test('breaks down by cause and city with a separate remote row and excludes sample/hidden cities', async () => {
    const after = await fetchSummary(anon())

    const envBefore = baseline.by_cause.find((c) => c.cause === 'environment')
    const envAfter = after.by_cause.find((c) => c.cause === 'environment')
    expect(
      (envAfter?.published_opportunities ?? 0) - (envBefore?.published_opportunities ?? 0),
    ).toBe(1)
    expect((envAfter?.confirmed_hours ?? 0) - (envBefore?.confirmed_hours ?? 0)).toBeCloseTo(4, 5)

    const eduBefore = baseline.by_cause.find((c) => c.cause === 'education')
    const eduAfter = after.by_cause.find((c) => c.cause === 'education')
    expect(
      (eduAfter?.published_opportunities ?? 0) - (eduBefore?.published_opportunities ?? 0),
    ).toBe(1)
    expect((eduAfter?.confirmed_hours ?? 0) - (eduBefore?.confirmed_hours ?? 0)).toBeCloseTo(0, 5)

    const testCityRow = after.by_city.find((c) => !c.is_remote && c.city === TEST_CITY)
    expect(testCityRow).toEqual({
      city: TEST_CITY,
      is_remote: false,
      published_opportunities: 1,
      confirmed_hours: 4,
    })

    expect(after.by_city.find((c) => c.city === UNCLAIMED_CITY)).toEqual({
      city: UNCLAIMED_CITY,
      is_remote: false,
      published_opportunities: 1,
      confirmed_hours: 0,
    })

    const remoteBefore = baseline.by_city.find((c) => c.is_remote)
    const remoteAfter = after.by_city.find((c) => c.is_remote)
    expect(
      (remoteAfter?.published_opportunities ?? 0) - (remoteBefore?.published_opportunities ?? 0),
    ).toBe(1)
    expect(remoteAfter?.city).toBeNull()

    expect(after.by_city.find((c) => c.city === SAMPLE_CITY)).toBeUndefined()
    expect(after.by_city.find((c) => c.city === HIDDEN_CITY)).toBeUndefined()
  })
})
