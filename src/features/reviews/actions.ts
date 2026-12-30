'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { notifyReviewCreated } from '@/features/organizations/notify'
import { routing } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'

const reviewInput = z.object({
  orgId: z.uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000),
})

/** The database refuses volunteers without Confirmed Hours above zero at the organization. */
export async function saveReview(
  orgId: string,
  rating: number,
  comment: string,
): Promise<{ ok: boolean }> {
  const parsed = reviewInput.safeParse({ orgId, rating, comment })
  if (!parsed.success) return { ok: false }
  const client = await userBackend(routing.defaultLocale)
  if (!client) return { ok: false }
  const { data, error } = await client.rpc('save_review', {
    p_org_id: parsed.data.orgId,
    p_rating: parsed.data.rating,
    p_comment: parsed.data.comment,
  })
  // The id of a new review; null after an edit.
  if (data) await notifyReviewCreated(data)
  revalidatePath('/[locale]/mis-postulaciones', 'page')
  revalidatePath('/[locale]/organizaciones/[id]', 'page')
  revalidatePath('/[locale]/voluntariados/[id]', 'page')
  return { ok: !error }
}
