export const CAUSES = [
  'environment',
  'animals',
  'education',
  'health',
  'hunger_poverty',
  'equality_inclusion',
  'children_elderly',
  'emergencies',
] as const

export type Cause = (typeof CAUSES)[number]

export function isCause(v: unknown): v is Cause {
  return typeof v === 'string' && (CAUSES as readonly string[]).includes(v)
}

/** Map pin color per cause; each keeps at least 3:1 contrast on the light map. */
export const CAUSE_COLORS: Record<Cause, string> = {
  environment: '#1b7f3b',
  animals: '#8a4b08',
  education: '#1f4fbf',
  health: '#c2185b',
  hunger_poverty: '#a35200',
  equality_inclusion: '#6a1b9a',
  children_elderly: '#00796b',
  emergencies: '#d52b1e',
}
