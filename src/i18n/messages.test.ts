import { expect, test } from 'vitest'

import en from '../../messages/en.json'
import es from '../../messages/es.json'

import { CAUSES } from '@/lib/causes'

const keys = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]: [string, unknown]) =>
    typeof v === 'object' && v ? keys(v, `${p}${k}.`) : [`${p}${k}`],
  )

const entries = (o: object, p = ''): [string, string][] =>
  Object.entries(o).flatMap(([k, v]: [string, unknown]) =>
    typeof v === 'object' && v ? entries(v, `${p}${k}.`) : [[`${p}${k}`, String(v)]],
  )

test('es and en have the same keys', () => {
  expect(keys(en).sort()).toEqual(keys(es).sort())
})

test('every cause has a label in both locales', () => {
  for (const c of CAUSES) {
    expect(es.causes[c]).toBeTruthy()
    expect(en.causes[c]).toBeTruthy()
  }
})

test('en copy uses US spelling and avoids banned glossary terms', () => {
  const ukSpelling =
    /\b(organis\w*|neighbour\w*|favour\w*|colour\w*|centre|cancelled|cancelling)\b/i
  const avoidedEn = /\b(listing|listings|gig|gigs|slot|slots|shift|shifts|newsletter|analytics)\b/i
  for (const [k, v] of entries(en)) {
    expect(v, `${k} should use US spelling`).not.toMatch(ukSpelling)
    expect(v, `${k} should follow GLOSSARY.md`).not.toMatch(avoidedEn)
  }
})

test('es copy follows GLOSSARY.md terminology', () => {
  const avoidedEs = /\b(oportunidad|oportunidades|boletín|estadísticas|constancia|denuncia)\b/i
  // "sesión" is allowed only for auth session expiry errors, not volunteer Sessions.
  const authSessionKeys = new Set([
    'organization.errors.session',
    'opportunityForm.errors.session',
    'apply.errors.login',
    'profile.errors.session',
  ])
  for (const [k, v] of entries(es)) {
    expect(v, `${k} should follow GLOSSARY.md`).not.toMatch(avoidedEs)
    if (!authSessionKeys.has(k)) {
      expect(v, `${k} should use fecha/jornada instead of sesión`).not.toMatch(
        /\bsesi[oó]n(?:es)?\b/i,
      )
    }
  }
})
