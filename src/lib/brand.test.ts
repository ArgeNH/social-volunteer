import { expect, test } from 'vitest'

import en from '../../messages/en.json'
import es from '../../messages/es.json'

import { BRAND } from './brand'

function strings(v: unknown, path = ''): [string, string][] {
  if (typeof v === 'string') return [[path, v]]
  if (v && typeof v === 'object')
    return Object.entries(v).flatMap(([k, x]) => strings(x, path ? `${path}.${k}` : k))
  return []
}

test('the brand is Una Mano', () => {
  expect(BRAND).toBe('Una Mano')
})

test('no message uses "Cerca" as the brand', () => {
  // "Cerca de mí" is the near-me action, not the brand.
  const offenders = [...strings(es), ...strings(en)].filter(
    ([path, text]) => path !== 'search.nearMe' && /\bCerca\b/.test(text),
  )
  expect(offenders).toEqual([])
})
