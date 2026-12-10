import { expect, test } from 'vitest'

import en from '../../messages/en.json'
import es from '../../messages/es.json'

import { CAUSES } from '@/lib/causes'

const keys = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]: [string, unknown]) =>
    typeof v === 'object' && v ? keys(v, `${p}${k}.`) : [`${p}${k}`],
  )

test('es and en have the same keys', () => {
  expect(keys(en).sort()).toEqual(keys(es).sort())
})

test('every cause has a label in both locales', () => {
  for (const c of CAUSES) {
    expect(es.causes[c]).toBeTruthy()
    expect(en.causes[c]).toBeTruthy()
  }
})
