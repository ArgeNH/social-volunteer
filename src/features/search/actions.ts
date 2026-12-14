'use server'

import { headers } from 'next/headers'
import { z } from 'zod'

import { interpretSearch, type NlSearchResult } from './nl-search'
import { listPlaces } from './search-opportunities'

import { routing } from '@/i18n/routing'
import { adminBackend } from '@/lib/backend/admin'
import { publicBackend } from '@/lib/backend/public-server'
import { clientIp } from '@/lib/client-ip'

/** "Cuéntanos qué quieres hacer": works without a session. */
export async function interpretSearchAction(text: unknown): Promise<NlSearchResult> {
  // The length limit is checked on the trimmed text inside, where it answers `tooLong`.
  const parsed = z.string().safeParse(text)
  if (!parsed.success) return { kind: 'simple' }
  return interpretSearch({
    text: parsed.data,
    ip: clientIp(await headers()),
    now: new Date(),
    admin: adminBackend(),
    places: () => listPlaces(publicBackend(routing.defaultLocale)),
  })
}
