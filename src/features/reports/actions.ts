'use server'

import { z } from 'zod'

import { reportErrorResult, type ReportErrorResult } from './errors'

import { notifyAdmins } from '@/features/admin/notify'
import { routing } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'
import { Constants } from '@/lib/backend/types'

const input = z.object({
  targetType: z.enum(Constants.public.Enums.report_target),
  targetId: z.uuid(),
  reason: z.enum(Constants.public.Enums.report_reason),
  details: z.string().trim().max(500),
})

/** Saves the caller's report and tells the admins; RLS checks that the target is visible. */
export async function sendReport(
  report: z.infer<typeof input>,
): Promise<'sent' | ReportErrorResult> {
  const parsed = input.safeParse(report)
  if (!parsed.success) return 'error'
  // The locale only picks the language of auth messages.
  const client = await userBackend(routing.defaultLocale)
  if (!client) return 'error'
  const { targetType, targetId, reason, details } = parsed.data
  const { error } = await client.from('reports').insert({
    target_type: targetType,
    target_id: targetId,
    reason,
    ...(details ? { details } : {}),
  })
  if (error) return reportErrorResult(error)
  await notifyAdmins(targetType, targetId)
  return 'sent'
}
