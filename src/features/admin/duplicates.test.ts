import { expect, test } from 'vitest'

import { findDuplicates, type KnownOrg } from './duplicates'

const known = (id: string, over: Partial<KnownOrg> = {}): KnownOrg => ({
  id,
  name: `Org ${id}`,
  legal_id: null,
  website: null,
  status: 'verified',
  has_owner: true,
  ...over,
})
const org = { id: 'new', legal_id: '900.123.456-7K', website: 'https://www.saciar.org.co/quienes' }
const ids = (orgs: KnownOrg[]) => orgs.map((o) => o.id)

test('the same NIT counts whatever its dots, hyphens and case', () => {
  const { legalId, site } = findDuplicates(org, [
    known('same', { legal_id: '9001234567k' }),
    known('other', { legal_id: '900123456-8' }),
    known('none'),
  ])
  expect(ids(legalId)).toEqual(['same'])
  expect(site).toEqual([])
})

test('the same website counts, except on social networks and form builders', () => {
  const others = [
    known('same', { website: 'https://saciar.org.co' }),
    known('other', { website: 'https://otra.org.co' }),
    known('social', { website: 'https://www.instagram.com/otra' }),
  ]
  expect(ids(findDuplicates(org, others).site)).toEqual(['same'])
  const social = { ...org, website: 'https://www.instagram.com/saciar' }
  expect(findDuplicates(social, others).site).toEqual([])
})

test('an organization is not its own duplicate, and a NIT of only signs matches nothing', () => {
  expect(findDuplicates(org, [known('new', org)])).toEqual({ legalId: [], site: [] })
  const signs = { id: 'new', legal_id: '-----', website: null }
  expect(findDuplicates(signs, [known('a', { legal_id: '.....' })]).legalId).toEqual([])
})
