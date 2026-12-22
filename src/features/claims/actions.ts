'use server'

import { revalidatePath } from 'next/cache'
import { hasLocale } from 'next-intl'
import { z } from 'zod'

import { notifyClaimDecision } from './notify'
import { claimErrorKey, claimSchema } from './schema'

import { notifyAdmins } from '@/features/admin/notify'
import type { FormState } from '@/features/organizations/actions'
import { routing } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'

/** `errors` maps a field name (or `form`) to a key under `claims.errors`. */
export async function requestClaim(_prev: FormState, form: FormData): Promise<FormState> {
  const orgId = z.uuid().safeParse(form.get('org_id'))
  const parsed = claimSchema.safeParse(Object.fromEntries(form))
  if (!orgId.success) return { ok: false, errors: { form: 'unknown' } }
  if (!parsed.success)
    return {
      ok: false,
      errors: Object.fromEntries(
        parsed.error.issues.map((i) => [String(i.path[0]), String(i.path[0])]),
      ),
    }
  const locale = form.get('locale')
  const client = await userBackend(
    hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
  )
  if (!client) return { ok: false, errors: { form: 'session' } }
  const d = parsed.data
  const { data: claimId, error } = await client.rpc('request_organization_claim', {
    p_org_id: orgId.data,
    p_role_title: d.role_title,
    p_kind: d.kind,
    ...(d.kind === 'manage' ? { p_legal_id: d.legal_id } : {}),
    p_email: d.email,
    p_message: d.message,
  })
  if (error) return { ok: false, errors: { form: claimErrorKey(error) } }
  await notifyAdmins('claim', claimId)
  // The page shows the pending claim instead of the form.
  revalidatePath('/[locale]/organizaciones/[id]/administrar', 'page')
  return { ok: true }
}

const decision = z.discriminatedUnion('decision', [
  z.object({ id: z.uuid(), decision: z.literal('approved') }),
  z.object({
    id: z.uuid(),
    decision: z.literal('rejected'),
    reason: z.string().trim().min(1).max(500),
  }),
])

/** Approves or rejects a claim; the SQL function checks is_admin. `error` is a `claims.errors` key. */
export async function decideClaim(
  id: string,
  choice: 'approved' | 'rejected',
  reason: string,
): Promise<{ ok: true } | { ok: false; error: ReturnType<typeof claimErrorKey> }> {
  const parsed = decision.safeParse({ id, decision: choice, reason })
  if (!parsed.success) return { ok: false, error: 'unknown' }
  // The locale only picks the language of auth messages.
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false, error: 'unknown' }
  const d = parsed.data
  const { error } = await client.rpc('admin_decide_claim', {
    p_id: d.id,
    p_decision: d.decision,
    ...(d.decision === 'rejected' ? { p_reason: d.reason } : {}),
  })
  if (error) return { ok: false, error: claimErrorKey(error) }
  await notifyClaimDecision(d.id)
  revalidatePath('/[locale]/admin', 'page')
  // An approval changes the badge everywhere the organization appears, or removes it from there.
  if (d.decision === 'approved') revalidatePath('/', 'layout')
  return { ok: true }
}
