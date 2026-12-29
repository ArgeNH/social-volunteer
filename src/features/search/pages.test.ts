import { describe, expect, test } from 'vitest'

import { clampPage, pageCount, pageOfRow, pageRows, pageSlots, parsePage, searchUrl } from './pages'

describe('parsePage', () => {
  const p = (q: string) => parsePage(new URLSearchParams(q))

  test('reads the page of the address', () => {
    expect(p('cause=animals&page=3')).toBe(3)
  })

  test('is 1 without a page or with an invalid one', () => {
    for (const q of ['', 'page=', 'page=0', 'page=-2', 'page=2.5', 'page=1e3', 'page=abc'])
      expect(p(q)).toBe(1)
  })
})

test('a page past the end is the last one', () => {
  expect(clampPage(3, 64)).toBe(3)
  expect(clampPage(7, 64)).toBe(6)
  expect(clampPage(parsePage(new URLSearchParams(`page=${'9'.repeat(400)}`)), 64)).toBe(6)
  expect(clampPage(2, 0)).toBe(1)
})

test('there are 12 results in a page', () => {
  expect([0, 1, 12, 13, 24, 25, 200].map(pageCount)).toEqual([1, 1, 1, 2, 2, 3, 17])
})

test('a row is in the page that shows it', () => {
  const rows = Array.from({ length: 25 }, (_, i) => i)
  expect(pageRows(rows, 2)).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23])
  expect(pageRows(rows, 3)).toEqual([24])
  expect([0, 11, 12, 24].map(pageOfRow)).toEqual([1, 1, 2, 3])
})

test('the address leaves out page 1', () => {
  expect(searchUrl('/es/buscar', '', 1)).toBe('/es/buscar')
  expect(searchUrl('/es/buscar', '', 2)).toBe('/es/buscar?page=2')
  expect(searchUrl('/es/buscar', 'cause=animals', 1)).toBe('/es/buscar?cause=animals')
  expect(searchUrl('/es/buscar', 'cause=animals', 2)).toBe('/es/buscar?cause=animals&page=2')
})

test('the controls show every page up to 5, then the ends and the current one', () => {
  expect(pageSlots(2, 5)).toEqual([1, 2, 3, 4, 5])
  expect(pageSlots(1, 17)).toEqual([1, 2, 3, null, 17])
  expect(pageSlots(3, 17)).toEqual([1, 2, 3, null, 17])
  expect(pageSlots(9, 17)).toEqual([1, null, 9, null, 17])
  expect(pageSlots(15, 17)).toEqual([1, null, 15, 16, 17])
  expect(pageSlots(17, 17)).toEqual([1, null, 15, 16, 17])
})
