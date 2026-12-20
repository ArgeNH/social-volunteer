import { describe, expect, test } from 'vitest'

import { APPROVED_BY_AUTHOR, PUBLIC_CALLS, PUBLIC_ORGS } from './public-calls'
import { toSql } from './to-sql'

describe('public calls', () => {
  test('there are calls and every one belongs to a public org', () => {
    expect(PUBLIC_CALLS.length).toBeGreaterThanOrEqual(2)
    const orgIds = new Set(PUBLIC_ORGS.map((o) => o.id))
    for (const c of PUBLIC_CALLS) expect(orgIds.has(c.org_id)).toBe(true)
  })

  test("every public call links an https source on its organizer's own site", () => {
    for (const c of PUBLIC_CALLS) {
      const org = PUBLIC_ORGS.find((o) => o.id === c.org_id)
      const source = new URL(c.sourceUrl)
      const site = new URL(org?.website ?? '').hostname.replace(/^www\./, '')
      expect(source.protocol).toBe('https:')
      // TECHO keeps its volunteer pages in its own Google Workspace site.
      const own =
        source.hostname.endsWith(site) ||
        (site.endsWith('techo.org') &&
          c.sourceUrl.startsWith('https://sites.google.com/techo.org/'))
      expect(own, c.sourceUrl).toBe(true)
    }
  })

  test('ids are unique, and so is the place of each listing of the same source', () => {
    expect(new Set(PUBLIC_CALLS.map((c) => c.id)).size).toBe(PUBLIC_CALLS.length)
    const places = PUBLIC_CALLS.map((c) => `${c.sourceUrl} ${c.city ?? ''}`)
    expect(new Set(places).size).toBe(places.length)
  })

  test('sessions end after they start', () => {
    for (const s of PUBLIC_CALLS.flatMap((c) => c.sessions))
      expect(Date.parse(s.ends_at)).toBeGreaterThan(Date.parse(s.starts_at))
  })

  test('coordinates come in pairs, inside Colombia, and only with an address', () => {
    for (const c of PUBLIC_CALLS) {
      expect(c.lat === null).toBe(c.lng === null)
      if (c.lat === null) continue
      expect(c.address).not.toBeNull()
      expect(c.lat).toBeGreaterThanOrEqual(-4.3)
      expect(c.lat).toBeLessThanOrEqual(13.5)
      expect(c.lng).toBeGreaterThanOrEqual(-79.1)
      expect(c.lng).toBeLessThanOrEqual(-66.8)
    }
  })

  test('public calls and orgs are not marked as sample', () => {
    for (const x of [...PUBLIC_CALLS, ...PUBLIC_ORGS]) expect(x.is_sample).toBe(false)
  })

  test('only the calls the author approved are published', () => {
    const sql = toSql({ orgs: [], opportunities: [], sessions: [] })
    expect(sql.match(/'published'/g)).toHaveLength(APPROVED_BY_AUTHOR.length)
    expect(sql.match(/'draft'/g) ?? []).toHaveLength(
      PUBLIC_CALLS.length - APPROVED_BY_AUTHOR.length,
    )
  })
})
