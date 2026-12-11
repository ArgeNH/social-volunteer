/** Who the home speaks to: volunteers at `/`, organizations at `ORG_PATH`. */
export type Audience = 'vol' | 'org'

export const ORG_PATH = '/para-organizaciones'

export function isLanding(pathname: string): boolean {
  return pathname === '/' || pathname === ORG_PATH
}
