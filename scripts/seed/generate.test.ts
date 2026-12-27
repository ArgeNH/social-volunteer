import { describe, expect, test } from 'vitest'

import { generateSeed } from './generate'
import { PUBLIC_CALLS } from './public-calls'
import { toSql } from './to-sql'

import { CAUSES } from '@/lib/causes'

const now = new Date('2026-12-10T12:00:00Z')
const data = generateSeed({ seed: 42, now })
const DAY = 24 * 60 * 60 * 1000

describe('generateSeed', () => {
  test('≥ 10 orgs and ≥ 40 opportunities', () => {
    expect(data.orgs.length).toBeGreaterThanOrEqual(10)
    expect(data.opportunities.length).toBeGreaterThanOrEqual(40)
  })

  test('every cause appears at least 3 times', () => {
    for (const c of CAUSES) {
      expect(data.opportunities.filter((o) => o.cause === c).length).toBeGreaterThanOrEqual(3)
    }
  })

  test('in-person opportunities are inside Bogotá bbox', () => {
    for (const o of data.opportunities.filter((o) => !o.is_remote)) {
      expect(o.lat).toBeGreaterThanOrEqual(4.45)
      expect(o.lat).toBeLessThanOrEqual(4.85)
      expect(o.lng).toBeGreaterThanOrEqual(-74.25)
      expect(o.lng).toBeLessThanOrEqual(-73.99)
    }
  })

  test('≥ 15 % are remote and have null lat/lng', () => {
    const remote = data.opportunities.filter((o) => o.is_remote)
    expect(remote.length / data.opportunities.length).toBeGreaterThanOrEqual(0.15)
    for (const o of remote) {
      expect(o.lat).toBeNull()
      expect(o.lng).toBeNull()
    }
  })

  test('recurring opportunities have sessions weekly for the next 8 weeks from now', () => {
    const recurring = data.opportunities.filter((o) => o.schedule_type === 'recurring')
    expect(recurring.length).toBeGreaterThan(0)
    for (const o of recurring) {
      const starts = data.sessions
        .filter((s) => s.opportunity_id === o.id)
        .map((s) => new Date(s.starts_at).getTime())
        .sort((a, b) => a - b)
      expect(starts).toHaveLength(8)
      expect(starts[0]).toBeGreaterThan(now.getTime())
      expect(starts.slice(1).map((t, i) => t - (starts[i] ?? 0))).toEqual(Array(7).fill(7 * DAY))
    }
  })

  test('one_off have exactly 1 session', () => {
    for (const o of data.opportunities.filter((o) => o.schedule_type === 'one_off')) {
      expect(data.sessions.filter((s) => s.opportunity_id === o.id)).toHaveLength(1)
    }
  })

  test('sessions end after they start', () => {
    for (const s of data.sessions) expect(new Date(s.ends_at) > new Date(s.starts_at)).toBe(true)
  })

  test('deterministic', () => {
    expect(toSql(generateSeed({ seed: 42, now }))).toBe(toSql(generateSeed({ seed: 42, now })))
  })
})

describe('toSql', () => {
  test('escapes quotes', () => {
    const d = generateSeed({ seed: 1, now })
    const first = d.opportunities[0]
    if (!first) throw new Error('no opportunities')
    first.title = "Café d'Ana"
    expect(toSql(d)).toContain("'Café d''Ana'")
  })

  test('only touches sample rows and the public calls nobody manages', () => {
    const sql = toSql(data)
    expect(sql).not.toMatch(/owner_user_id = /)
    expect(sql).toContain(
      "where organizations.owner_user_id is null and organizations.status <> 'rejected'",
    )
    expect(sql).toContain('delete from public.organizations where is_sample and id not in (')
    for (const c of PUBLIC_CALLS) expect(sql).toContain(`'${c.sourceUrl}'`)
  })

  test('re-running upserts by id, so rows users point at (favorites) survive', () => {
    const sql = toSql(data)
    // A delete of a current org or opportunity would cascade into favorites.
    expect(sql).not.toContain('delete from public.organizations where is_sample;')
    expect(sql).not.toContain('delete from public.organizations where id in (')
    expect(sql.match(/on conflict \(id\) do update set/g)?.length).toBe(2)
    expect(sql).toContain(
      'delete from public.opportunity_sessions where opportunity_id in (select id from seed_opportunities)',
    )
  })
})
