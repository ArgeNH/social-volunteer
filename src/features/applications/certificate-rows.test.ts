import { expect, test } from 'vitest'

import { certificateRowIds } from './certificate-rows'

test('one certificate per Voluntariado, on its first date with confirmed hours', () => {
  const row = (id: string, opportunityId: string, hours: number | null, status = 'approved') => ({
    id,
    opportunityId,
    hours,
    status,
  })
  expect(
    certificateRowIds([
      row('a0', 'A', 0),
      row('a1', 'A', 2),
      row('a2', 'A', 3),
      row('b1', 'B', null),
      row('c1', 'C', 4, 'cancelled'),
      row('d1', 'D', 1),
    ]),
  ).toEqual(new Set(['a1', 'd1']))
})
