import type { BackendClient } from '@/lib/backend/browser'
import type { Tables } from '@/lib/backend/types'
import type { OrgBadgeInput } from '@/lib/org-badge'

export type OpportunitySession = Pick<
  Tables<'opportunity_sessions'>,
  'id' | 'starts_at' | 'ends_at' | 'spots_total' | 'spots_confirmed'
>

export type OpportunityDetail = Tables<'opportunities'> & {
  organization: Pick<Tables<'organizations'>, 'name' | 'website'> & OrgBadgeInput
  sessions: (OpportunitySession & {
    spots_left: number
  })[]
  allSessions: OpportunitySession[]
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
      '*, organization:organizations!inner(name, website, status, owner_user_id, is_sample), sessions:opportunity_sessions(id, starts_at, ends_at, spots_total, spots_confirmed)',
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(`opportunity failed: ${error.code}`)
  if (!data) return null
  // Timestamps come as "+00:00", not "Z": compare as dates, not strings.
  const now = Date.now()
  const allSessions = [...data.sessions].sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  )
  const sessions = allSessions.filter((s) => Date.parse(s.starts_at) > now)
  if (sessions.length === 0) return { ...data, sessions: [], allSessions }
  const { data: spots, error: e } = await client.rpc('session_spots', {
    p_session_ids: sessions.map((s) => s.id),
  })
  if (e) throw new Error(`session spots failed: ${e.code}`)
  const approved = new Map(spots.map((r) => [r.session_id, r.approved]))
  return {
    ...data,
    allSessions,
    sessions: sessions.map((s) => ({
      ...s,
      spots_left: Math.max(0, s.spots_total - (approved.get(s.id) ?? 0)),
    })),
  }
}
