import type { BackendClient } from '@/lib/backend/browser'
import type { Tables } from '@/lib/backend/types'

export type OpportunityDetail = Tables<'opportunities'> & {
  organization: Pick<Tables<'organizations'>, 'name' | 'status' | 'website'>
  sessions: Pick<Tables<'opportunity_sessions'>, 'id' | 'starts_at' | 'ends_at' | 'spots_total'>[]
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getOpportunity(
  client: BackendClient,
  id: string,
): Promise<OpportunityDetail | null> {
  if (!UUID.test(id)) return null
  const { data, error } = await client
    .from('opportunities')
    .select(
      '*, organization:organizations!inner(name, status, website), sessions:opportunity_sessions(id, starts_at, ends_at, spots_total)',
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(`opportunity failed: ${error.code}`)
  if (!data) return null
  // Timestamps come as "+00:00", not "Z": compare as dates, not strings.
  const now = Date.now()
  const sessions = data.sessions
    .filter((s) => Date.parse(s.starts_at) > now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
  return { ...data, sessions }
}
