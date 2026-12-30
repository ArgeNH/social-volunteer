'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { notifyChanges } from '@/features/applications/notify-changes'
import {
  notifyOpportunityHidden,
  notifyOrganizationDecision,
} from '@/features/organizations/notify'
import { routing } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import type { Enums } from '@/lib/backend/types'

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
  await notifyOrganizationDecision(d.orgId)
  revalidatePath('/[locale]/admin', 'page')
  return { ok: true }
}

const callInput = z.object({ id: z.uuid(), action: z.enum(['reviewed', 'closed']) })

/** Marks a Public Call as reviewed today or closed; the SQL function checks is_admin. */
export async function reviewPublicCall(
  id: string,
  action: 'reviewed' | 'closed',
): Promise<{ ok: boolean }> {
  const parsed = callInput.safeParse({ id, action })
  if (!parsed.success) return { ok: false }
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false }
  const { error } = await client.rpc('admin_review_public_call', {
    p_id: parsed.data.id,
    p_action: parsed.data.action,
  })
  if (error) return { ok: false }
  // Either one can add the call to every public page or take it down.
  revalidatePath('/', 'layout')
  return { ok: true }
}

const resolveInput = z.object({
  targetType: z.enum(['opportunity', 'review']),
  targetId: z.uuid(),
  action: z.enum(['dismiss', 'hide']),
})

/** Dismisses or hides a reported target; the SQL function checks is_admin. */
export async function resolveReports(
  targetType: Enums<'report_target'>,
  targetId: string,
  action: 'dismiss' | 'hide',
): Promise<{ ok: boolean }> {
  const parsed = resolveInput.safeParse({ targetType, targetId, action })
  if (!parsed.success) return { ok: false }
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false }
  const { error } = await client.rpc('admin_resolve_reports', {
    p_target_type: parsed.data.targetType,
    p_target_id: parsed.data.targetId,
    p_action: parsed.data.action,
  })
  if (error) return { ok: false }
  revalidatePath('/[locale]/admin', 'page')
  // Hiding removes the opportunity from every public page.
  if (parsed.data.action === 'hide') {
    revalidatePath('/', 'layout')
    if (parsed.data.targetType === 'opportunity') {
      await notifyChanges(parsed.data.targetId)
      await notifyOpportunityHidden(parsed.data.targetId)
    }
  }
  return { ok: true }
}
