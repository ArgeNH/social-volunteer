import { describe, expect, test } from 'vitest'

import { CAUSE_COLORS, CAUSES, isCause } from './causes'

test('isCause', () => {
  expect(isCause('animals')).toBe(true)
  expect(isCause('cats')).toBe(false)
  expect(isCause(3)).toBe(false)
})

describe('CAUSE_COLORS', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]
    return (hi + 0.05) / (lo + 0.05)
  }

  test('one distinct color per cause with at least 3:1 contrast on the light map', () => {
    expect(Object.keys(CAUSE_COLORS).sort()).toEqual([...CAUSES].sort())
    expect(new Set(Object.values(CAUSE_COLORS)).size).toBe(CAUSES.length)
    for (const c of Object.values(CAUSE_COLORS))
      expect(contrast(c, '#f2efe9')).toBeGreaterThanOrEqual(3)
  })
})
