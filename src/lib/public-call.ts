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

/** The year a source last changed when that was over 12 months ago; null if recent or unknown. */
export function oldSourceYear(modifiedOn: string | null, today: string): string | null {
  const yearAgo = `${String(Number(today.slice(0, 4)) - 1)}${today.slice(4)}`
  return modifiedOn !== null && modifiedOn < yearAgo ? modifiedOn.slice(0, 4) : null
}
