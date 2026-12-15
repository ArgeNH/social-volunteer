'use server'

import { hasLocale } from 'next-intl'

import { ensureProfile } from './ensure-profile'
import { getMyProfile, updateMyProfile } from './profile-service'
import {
  profileSchema,
  toProfileUpdate,
  type GeocodedCity,
  type ProfilePreferences,
} from './schema'

import { routing, type Locale } from '@/i18n/routing'
import { getServerUser, userBackend } from '@/lib/backend/server'
import { getSiteUrl, publicEnv } from '@/lib/env'
import { geocodeCity } from '@/lib/geocode'

/** `errors` maps a field name (or `form`) to a key under `profile.errors`. */
export interface ProfileFormState {
  ok: boolean
  saved?: boolean
  profile?: ProfilePreferences
  errors?: Record<string, string>
}

const str = (form: FormData, key: string): string => {
  const v = form.get(key)
  return typeof v === 'string' ? v : ''
}

const uiLocaleOf = (form: FormData): Locale => {
  const v = str(form, 'ui_locale')
  return hasLocale(routing.locales, v) ? v : routing.defaultLocale
}

function fieldErrors(issues: { path: PropertyKey[] }[]): ProfileFormState {
  const errors: Record<string, string> = {}
  for (const { path } of issues) {
    const field = String(path[0] ?? 'form')
    errors[field] = field
  }
  return { ok: false, errors }
}

export async function saveProfile(
  _prev: ProfileFormState,
  form: FormData,
): Promise<ProfileFormState> {
  const favoriteCauses = form
    .getAll('favorite_causes')
    .filter((v): v is string => typeof v === 'string')
  const digestOptIn = form.get('digest_opt_in') === 'on' || form.get('digest_opt_in') === 'true'

  const parsed = profileSchema.safeParse({
    display_name: str(form, 'display_name'),
    locale: str(form, 'locale'),
    home_city: str(form, 'home_city'),
    favorite_causes: favoriteCauses,
    digest_opt_in: digestOptIn,
  })
  if (!parsed.success) return fieldErrors(parsed.error.issues)

  const uiLocale = uiLocaleOf(form)
  const [user, client] = await Promise.all([getServerUser(), userBackend(uiLocale)])
  if (!user || !client) return { ok: false, errors: { form: 'session' } }

  try {
    await ensureProfile(client, user, uiLocale)
    const current = await getMyProfile(client, user.id)

    let geocoded: GeocodedCity | null = null
    if (parsed.data.home_city !== null) {
      const existingCity = current?.home_city?.trim()
      if (
        existingCity?.toLowerCase() === parsed.data.home_city.toLowerCase() &&
        current?.home_lat != null &&
        current.home_lng != null
      ) {
        geocoded = {
          city: existingCity,
          lat: current.home_lat,
          lng: current.home_lng,
        }
      } else {
        const geo = await geocodeCity(parsed.data.home_city, {
          apiKey: publicEnv.LOCATION_API_KEY,
          locale: parsed.data.locale,
          referer: getSiteUrl(),
        })
        if (!geo.ok) {
          return {
            ok: false,
            errors: {
              home_city:
                geo.reason === 'not_found' ? 'home_city_not_found' : 'home_city_unavailable',
            },
          }
        }
        geocoded = { city: geo.city, lat: geo.lat, lng: geo.lng }
      }
    }

    const payload = toProfileUpdate(parsed.data, geocoded)
    const saved = await updateMyProfile(client, user.id, payload)
    return { ok: true, saved: true, profile: saved }
  } catch {
    return { ok: false, errors: { form: 'unknown' } }
  }
}
