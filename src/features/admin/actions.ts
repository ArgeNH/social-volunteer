'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { routing } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'

const input = z.discriminatedUnion('decision', [
  z.object({ orgId: z.uuid(), decision: z.literal('verified') }),
  z.object({
    orgId: z.uuid(),
    decision: z.literal('rejected'),
    reason: z.string().trim().min(1).max(500),
  }),
])

export async function decideOrganization(
  orgId: string,
  decision: 'verified' | 'rejected',
  reason?: string,
): Promise<{ ok: boolean }> {
  const parsed = input.safeParse({ orgId, decision, reason })
  if (!parsed.success) return { ok: false }
  // The locale only picks the language of auth messages; the SQL function checks is_admin.
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false }
  const d = parsed.data
  const { error } = await client.rpc('admin_decide_organization', {
    p_org_id: d.orgId,
    p_decision: d.decision,
    ...(d.decision === 'rejected' ? { p_reason: d.reason } : {}),
  })
  if (error) return { ok: false }
  revalidatePath('/[locale]/admin', 'page')
  return { ok: true }
}
