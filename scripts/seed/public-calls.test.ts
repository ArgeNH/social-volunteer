import { describe, expect, test } from 'vitest'

import { APPROVED_BY_AUTHOR, PUBLIC_CALLS, PUBLIC_ORGS } from './public-calls'

const FROM = Date.parse('2026-12-16T00:00:00-05:00')
const TO = Date.parse('2027-02-28T23:59:59-05:00')

describe('public calls', () => {
  test('there are calls and every one belongs to a public org', () => {
    expect(PUBLIC_CALLS.length).toBeGreaterThanOrEqual(2)
    const orgIds = new Set(PUBLIC_ORGS.map((o) => o.id))
    for (const c of PUBLIC_CALLS) expect(orgIds.has(c.org_id)).toBe(true)
  })

  test("every public call links an https source on its organizer's own site", () => {
    for (const c of PUBLIC_CALLS) {
      const org = PUBLIC_ORGS.find((o) => o.id === c.org_id)
      const host = new URL(c.sourceUrl).hostname
      expect(c.sourceUrl).toMatch(/^https:\/\//)
      expect(
        org?.website && host.endsWith(new URL(org.website).hostname.replace(/^www\./, '')),
      ).toBe(true)
    }
  })

  test('every public call has a session between 2026-12-16 and 2027-02-28', () => {
    for (const c of PUBLIC_CALLS) {
      expect(
        c.sessions.some((s) => Date.parse(s.starts_at) >= FROM && Date.parse(s.starts_at) <= TO),
      ).toBe(true)
      for (const s of c.sessions)
        expect(Date.parse(s.ends_at)).toBeGreaterThan(Date.parse(s.starts_at))
    }
  })

  test('onsite public calls are inside Colombia', () => {
    for (const c of PUBLIC_CALLS.filter((x) => !x.is_remote)) {
      expect(c.lat).toBeGreaterThanOrEqual(-4.3)
      expect(c.lat).toBeLessThanOrEqual(13.5)
      expect(c.lng).toBeGreaterThanOrEqual(-79.1)
      expect(c.lng).toBeLessThanOrEqual(-66.8)
    }
  })

  test('public calls and orgs are not marked as sample', () => {
    for (const x of [...PUBLIC_CALLS, ...PUBLIC_ORGS]) expect(x.is_sample).toBe(false)
  })

  test('public calls start as drafts until the author approves them', () => {
    for (const c of PUBLIC_CALLS)
      expect(c.status).toBe(APPROVED_BY_AUTHOR.includes(c.id) ? 'published' : 'draft')
  })
})
