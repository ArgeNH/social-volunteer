/** "Varias ciudades": onsite, and the source names neither a city nor a point on the map. */
export function isSeveralCities(o: {
  is_remote: boolean
  city: string | null
  lat: number | null
}): boolean {
  return !o.is_remote && o.lat === null && !o.city?.trim()
}

/** "Sin fecha publicada": a Public Call that never had a Session; one whose Sessions passed is not. */
export function isUndated(o: { source_url: string | null; sessions: readonly unknown[] }): boolean {
  return o.source_url !== null && o.sessions.length === 0
}
