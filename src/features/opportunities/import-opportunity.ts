import 'server-only'

import { createHash } from 'node:crypto'

import { IMPORT_MAX_LENGTH, importModelOutput, type ImportedOpportunity } from './import'
import { INCLUDES } from './schema'

import { WEEKDAYS, WHEN } from '@/features/search/interpret'
import type { BackendClient } from '@/lib/backend/browser'
import { askModel } from '@/lib/bedrock'
import { CAUSES } from '@/lib/causes'
import { todayInBogota } from '@/lib/dates'
import { parseServerEnv } from '@/lib/env'

export type ImportResult =
  | { kind: 'ok'; imported: ImportedOpportunity }
  | { kind: 'tooLong' }
  /** The organization used its imports for today. */
  | { kind: 'limit' }
  /** No model configured, the model failed, or its answer was unusable. */
  | { kind: 'failed' }

function systemPrompt(now: Date): string {
  const today = todayInBogota(now)
  const weekday = WEEKDAYS[new Date(today).getUTCDay()] ?? ''
  return `You read a call for volunteers (Spanish or English) and extract its details as JSON.
Today in Bogotá is ${weekday} ${today}.
Answer with ONE JSON object and nothing else, with these keys (null when the text does not say):
- "title": a short title, at most 120 characters
- "description": the activity described in the text's own language, at most 4000 characters
- "cause": one of ${CAUSES.join(', ')}
- "city", "address": as written
- "date": YYYY-MM-DD, or MM-DD when the year is not given, for any explicit calendar date in the text (e.g. "9 de enero de 2027" is "2027-01-09")
- "when": one of ${WHEN.join(', ')} for any relative date expression in the text (e.g. "este sábado" is "saturday", "mañana" is "tomorrow"), even when an explicit "date" is also present
- "weekdays": a list of ${WEEKDAYS.join(', ')} when it repeats every week
- "start", "end": HH:MM in 24 hours
- "min_age": a number
- "skills": a list of short skills
- "languages": a list of two-letter codes, like "es"
- "includes": an object with ${INCLUDES.join(', ')} set to true when offered
- "contact": an email, phone or person to contact
Never invent what the text does not say.`
}

/**
 * Reads a pasted call for volunteers with Bedrock within the organization's daily limit. Saves
 * nothing: the result only prefills the form. The caller checks the organization is verified.
 */
export async function importOpportunity(deps: {
  text: string
  orgId: string
  now: Date
  admin: BackendClient
}): Promise<ImportResult> {
  const text = deps.text.trim()
  if (text.length > IMPORT_MAX_LENGTH) return { kind: 'tooLong' }
  if (!text) return { kind: 'failed' }
  try {
    const env = parseServerEnv(process.env)
    if (!env.BEDROCK_MODEL_ID) return { kind: 'failed' }
    const { data: allowed, error } = await deps.admin.rpc('take_ai_usage', {
      p_kind: 'import',
      p_key: createHash('sha256').update(deps.orgId).digest('hex'),
      p_window: 'day',
      p_limit: env.IMPORT_LIMIT_PER_ORG_DAY,
    })
    if (error) return { kind: 'failed' }
    if (!allowed) return { kind: 'limit' }
    const raw = await askModel({
      modelId: env.BEDROCK_MODEL_ID,
      region: env.BEDROCK_REGION,
      system: systemPrompt(deps.now),
      text,
      // Room for a 4000-character description.
      maxTokens: 2000,
      timeoutMs: 25_000,
    })
    const imported = importModelOutput(raw, deps.now)
    return imported ? { kind: 'ok', imported } : { kind: 'failed' }
  } catch {
    return { kind: 'failed' }
  }
}
