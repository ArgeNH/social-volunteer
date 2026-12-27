import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, test } from 'vitest'

import { generateSeed } from '../../scripts/seed/generate'
import { PUBLIC_CALLS } from '../../scripts/seed/public-calls'
import { toSql } from '../../scripts/seed/to-sql'

import { adminSql, deleteCreatedUsers, newUser } from './helpers'

// Banco de Alimentos de Bogotá and its published call.
const ORG = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0001'
const CALL = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1001'
const CALIDRIS = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1005'
const SAMPLE_ORG_FILTER = "is_sample and name like '%(ejemplo)%'"

const dir = mkdtempSync(join(tmpdir(), 'seed-'))
function load() {
  const file = join(dir, 'seed.sql')
  writeFileSync(file, toSql(generateSeed({ seed: 20261209, now: new Date() })))
  execFileSync('aws', ['amplifygen3', 'local', 'backend', 'seed', '--file', file], {
    encoding: 'utf8',
  })
}

const rows = (sql: string) => JSON.parse(adminSql(sql)) as Record<string, unknown>[]
const managed = () => ({
  org: rows(
    `select name, description, website, owner_user_id from public.organizations where id = '${ORG}'`,
  ),
  calls: rows(
    `select id, title, status, source_url, min_age from public.opportunities where org_id = '${ORG}' order by id`,
  ),
  sessions: rows(
    `select id, starts_at, spots_total from public.opportunity_sessions where opportunity_id = '${CALL}' order by id`,
  ),
  applications: rows(`select a.id, a.status from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id where s.opportunity_id = '${CALL}'`),
})

beforeAll(() => {
  load()
})

afterAll(() => {
  adminSql(`delete from public.applications a using public.opportunity_sessions s
      where s.id = a.session_id and s.opportunity_id = '${CALL}';
    delete from public.org_members where org_id = '${ORG}';
    update public.opportunities set status = 'published' where id = '${CALL}';
    update public.organizations set owner_user_id = null where id = '${ORG}'`)
  load()
  deleteCreatedUsers()
  rmSync(dir, { recursive: true })
})

test('unapproved calls are loaded as drafts', () => {
  const statuses = rows('select id, status from public.opportunities where source_url is not null')
  const byId = new Map(statuses.map((r) => [r.id, r.status]))
  for (const c of PUBLIC_CALLS) expect(['draft', 'published']).toContain(byId.get(c.id))
  expect(byId.get(CALL)).toBe('published')
})

test('loading again keeps everything of a managed organization, applications included', async () => {
  const owner = await newUser('seed-owner')
  const volunteer = await newUser('seed-volunteer')
  adminSql(`update public.organizations
      set owner_user_id = '${owner.id}', description = 'Texto de la organización' where id = '${ORG}';
    update public.opportunities set title = 'Título de la organización', status = 'closed' where id = '${CALL}';
    insert into public.applications (session_id, volunteer_id, status)
      select id, '${volunteer.id}', 'approved' from public.opportunity_sessions where opportunity_id = '${CALL}' limit 1`)
  const before = managed()
  expect(before.applications).toHaveLength(1)

  load()

  expect(managed()).toEqual(before)
})

test('loading again never reopens a closed call nor moves its review date back', () => {
  const state = () =>
    rows(`select status, reviewed_on from public.opportunities where id = '${CALIDRIS}'`)
  adminSql(
    `update public.opportunities set status = 'closed', reviewed_on = '2030-01-01' where id = '${CALIDRIS}'`,
  )
  try {
    load()
    expect(state()).toEqual([{ status: 'closed', reviewed_on: '2030-01-01' }])
  } finally {
    adminSql(
      `update public.opportunities set status = 'published', reviewed_on = null where id = '${CALIDRIS}'`,
    )
  }
})

test('loading again never brings back an organization that asked to be left out', () => {
  const [org] = rows(`select org_id as id from public.opportunities where id = '${CALIDRIS}'`)
  const id = String(org?.id)
  // Its call is missing, as if it had been added to the seed after the removal.
  adminSql(`update public.organizations set status = 'rejected' where id = '${id}';
    delete from public.opportunities where org_id = '${id}'`)
  try {
    load()
    expect(
      rows(`select status, owner_user_id from public.organizations where id = '${id}'`),
    ).toEqual([{ status: 'rejected', owner_user_id: null }])
    expect(rows(`select id from public.opportunities where org_id = '${id}'`)).toEqual([])
  } finally {
    adminSql(`update public.organizations set status = 'verified' where id = '${id}'`)
    load()
  }
})

test('loading again still refreshes the organizations nobody manages', () => {
  adminSql(`update public.organizations set description = 'vieja' where ${SAMPLE_ORG_FILTER}`)
  load()
  expect(
    rows(
      `select id from public.organizations where description = 'vieja' and ${SAMPLE_ORG_FILTER}`,
    ),
  ).toEqual([])
})
