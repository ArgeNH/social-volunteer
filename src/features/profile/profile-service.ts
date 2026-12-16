import type { ProfilePreferences, ProfileUpdatePayload } from './schema'

import type { BackendClient } from '@/lib/backend/browser'

const PROFILE_COLUMNS =
  'display_name, locale, home_city, home_lat, home_lng, favorite_causes, digest_opt_in'

type ProfileRow = Omit<ProfilePreferences, 'locale'> & { locale: string }

function toPreferences(row: ProfileRow): ProfilePreferences {
  return {
    display_name: row.display_name,
    locale: row.locale === 'en' ? 'en' : 'es',
    home_city: row.home_city,
    home_lat: row.home_lat,
    home_lng: row.home_lng,
    favorite_causes: row.favorite_causes,
    digest_opt_in: row.digest_opt_in,
  }
}

export async function getMyProfile(
  client: BackendClient,
  userId: string,
): Promise<ProfilePreferences | null> {
  const { data, error } = await client
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error(`getMyProfile failed: ${error.code}`)
  return data ? toPreferences(data) : null
}

export async function updateMyProfile(
  client: BackendClient,
  userId: string,
  payload: ProfileUpdatePayload,
): Promise<ProfilePreferences> {
  const { data, error } = await client
    .from('profiles')
    .update(payload)
    .eq('user_id', userId)
    .select(PROFILE_COLUMNS)
    .single()
  if (error) throw new Error(`updateMyProfile failed: ${error.code}`)
  return toPreferences(data)
}
