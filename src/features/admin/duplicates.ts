import { sameSite } from '@/features/claims/schema'
import type { Database } from '@/lib/backend/types'

type Row = Database['public']['Functions']['admin_known_organizations']['Returns'][number]
/** The generated type marks every returned column non-null. */
export type KnownOrg = Omit<Row, 'legal_id' | 'website'> & {
  legal_id: string | null
  website: string | null
}

const plainNit = (nit: string | null) => nit?.replace(/[.-]/g, '').toLowerCase() ?? ''

/** The other organizations with the same NIT or the same website: a warning, never a block. */
export function findDuplicates(
  org: Pick<KnownOrg, 'id' | 'legal_id' | 'website'>,
  known: KnownOrg[],
) {
  // shortcut: compares in memory every organization one query returns, move to SQL past 1000.
  const others = known.filter((o) => o.id !== org.id)
  const nit = plainNit(org.legal_id)
  return {
    legalId: others.filter((o) => nit !== '' && plainNit(o.legal_id) === nit),
    site: others.filter((o) => sameSite(o.website, org.website)),
  }
}

/** What to call it: without an owner, it was transcribed from its own site or asked to be removed. */
export const knownOrgState = (o: KnownOrg) =>
  o.has_owner ? o.status : o.status === 'rejected' ? 'removed' : 'unclaimed'
