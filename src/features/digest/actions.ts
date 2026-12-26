'use server'

import { unsubscribeFromDigest, type UnsubscribeResult } from './unsubscribe'

import { adminBackend } from '@/lib/backend/admin'

/** No session needed: the signed token says whose Weekly Digest to turn off. */
export async function confirmUnsubscribe(
  _prev: UnsubscribeResult | null,
  form: FormData,
): Promise<UnsubscribeResult> {
  const token = form.get('token')
  return unsubscribeFromDigest(typeof token === 'string' ? token : undefined, {
    db: adminBackend(),
    secret: process.env.JOB_SECRET ?? '',
  })
}
