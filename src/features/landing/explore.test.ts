import { expect, test } from 'vitest'

import { dateRange, exploreQuery } from './explore'

const at = (iso: string) => new Date(iso)

// 2026-12-14 is a Monday; the 19th a Saturday and the 20th a Sunday.
test('weekend is the coming Saturday and Sunday, in Bogotá', () => {
  expect(dateRange('weekend', at('2026-12-14T15:00:00Z'))).toEqual({
    from: '2026-12-19',
    to: '2026-12-20',
  })
  expect(dateRange('weekend', at('2026-12-19T15:00:00Z'))).toEqual({
    from: '2026-12-19',
    to: '2026-12-20',
  })
  expect(dateRange('weekend', at('2026-12-20T15:00:00Z'))).toEqual({
    from: '2026-12-20',
    to: '2026-12-20',
  })
})

test('late evening in Bogotá is still that day, although UTC is already tomorrow', () => {
  // 22:00 Monday in Bogotá = 03:00 Tuesday UTC
  expect(dateRange('week', at('2026-12-15T03:00:00Z'))).toEqual({
    from: '2026-12-14',
    to: '2026-12-20',
  })
  // 22:00 Saturday in Bogotá: the weekend is still today and tomorrow
  expect(dateRange('weekend', at('2026-12-20T03:00:00Z'))).toEqual({
    from: '2026-12-19',
    to: '2026-12-20',
  })
})

test('month runs to its last day; any adds no dates', () => {
  expect(dateRange('month', at('2026-12-14T15:00:00Z'))).toEqual({
    from: '2026-12-14',
    to: '2026-12-31',
  })
  expect(dateRange('month', at('2028-02-10T15:00:00Z'))).toEqual({
    from: '2028-02-10',
    to: '2028-02-29',
  })
  expect(dateRange('any', at('2026-12-14T15:00:00Z'))).toEqual({})
})

test('explore query is onsite with the chosen filters', () => {
  const now = at('2026-12-14T15:00:00Z')
  expect(exploreQuery({ radiusKm: 10, when: 'any' }, now)).toBe('mode=onsite')
  expect(exploreQuery({ cause: 'animals', radiusKm: 25, when: 'weekend' }, now)).toBe(
    'radius=25&cause=animals&mode=onsite&from=2026-12-19&to=2026-12-20',
  )
})
