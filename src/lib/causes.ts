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
