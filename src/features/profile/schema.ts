import { z } from 'zod'

import { CAUSES, type Cause } from '@/lib/causes'
import type { Locale } from '@/i18n/routing'

const homeCity = z.preprocess((v) => {
  if (typeof v !== 'string') return null
  const trimmed = v.trim()
  return trimmed === '' ? null : trimmed
}, z.string().max(80).nullable())

export const profileSchema = z.object({
  display_name: z.string().trim().min(2).max(80),
  locale: z.enum(['es', 'en']),
  home_city: homeCity,
  favorite_causes: z
    .array(z.enum(CAUSES))
    .default([])
    .transform((items) => [...new Set(items)]),
  digest_opt_in: z.boolean(),
})

export type ProfileInput = z.infer<typeof profileSchema>

export interface GeocodedCity {
  city: string
  lat: number
  lng: number
}

export interface ProfilePreferences {
  display_name: string | null
  locale: Locale
  home_city: string | null
  home_lat: number | null
  home_lng: number | null
  favorite_causes: Cause[]
  digest_opt_in: boolean
}

export interface ProfileUpdatePayload {
  display_name: string
  locale: Locale
  home_city: string | null
  home_lat: number | null
  home_lng: number | null
  favorite_causes: Cause[]
  digest_opt_in: boolean
}

export function toProfileUpdate(
  input: ProfileInput,
  geocoded: GeocodedCity | null,
): ProfileUpdatePayload {
  if (input.home_city === null) {
    return {
      display_name: input.display_name,
      locale: input.locale,
      home_city: null,
      home_lat: null,
      home_lng: null,
      favorite_causes: input.favorite_causes,
      digest_opt_in: input.digest_opt_in,
    }
  }
  return {
    display_name: input.display_name,
    locale: input.locale,
    home_city: geocoded?.city ?? input.home_city,
    home_lat: geocoded?.lat ?? null,
    home_lng: geocoded?.lng ?? null,
    favorite_causes: input.favorite_causes,
    digest_opt_in: input.digest_opt_in,
  }
}
