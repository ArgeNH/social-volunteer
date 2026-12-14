import 'server-only'

import { createHash } from 'node:crypto'

import { QUERY_MAX_LENGTH } from './filters'
import { WHEN, interpretModelOutput, type Interpretation } from './interpret'
import type { Place } from './search-opportunities'

import type { BackendClient } from '@/lib/backend/browser'
import { askModel } from '@/lib/bedrock'
import { CAUSES } from '@/lib/causes'
import { parseServerEnv } from '@/lib/env'

export type NlSearchResult =
  | { kind: 'ai'; filters: Interpretation }
  /** Over the limit, no model configured, or a bad answer: search the text as keywords. */
  | { kind: 'simple' }
  | { kind: 'tooLong' }

function systemPrompt(now: Date, places: Pick<Place, 'city'>[]): string {
  const today = new Date(now.getTime() - 5 * 3_600_000)
  const weekday = today.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
  return `You turn a volunteer's search sentence (Spanish or English) into JSON filters.
Today in Bogotá is ${weekday} ${today.toISOString().slice(0, 10)}.
Answer with ONE JSON object and nothing else, with these keys (null when not said):
- "cause": one of ${CAUSES.join(', ')}
- "place": the city or place named, copied as written; known cities: ${places.map((p) => p.city).join(', ') || 'none'}
- "mode": "onsite", "remote" or "any"
- "when": one of ${WHEN.join(', ')} for relative days ("este sábado" is "saturday")
- "from", "to": YYYY-MM-DD, only for explicit dates
- "keywords": the remaining words that describe the activity, without the cause, place or dates`
}

/**
 * Interprets a search sentence with Bedrock within the usage limits. Every failure ends in
 * `simple`, never an error: the caller then searches the text as keywords.
 */
export async function interpretSearch(deps: {
  text: string
  ip: string | null
  now: Date
  admin: BackendClient
  places: () => Promise<Place[]>
}): Promise<NlSearchResult> {
  const text = deps.text.trim()
  if (text.length > QUERY_MAX_LENGTH) return { kind: 'tooLong' }
  if (!text) return { kind: 'simple' }
  try {
    const env = parseServerEnv(process.env)
    if (!env.BEDROCK_MODEL_ID) return { kind: 'simple' }
    const { data: allowed, error } = await deps.admin.rpc('take_ai_usage', {
      p_kind: 'nl_search',
      // Only a hash is stored; requests without an IP share one key.
      p_key: createHash('sha256')
        .update(deps.ip ?? 'unknown')
        .digest('hex'),
      p_window: 'hour',
      p_limit: env.NL_SEARCH_LIMIT_PER_IP_HOUR,
      p_daily_cap: env.NL_SEARCH_LIMIT_PER_DAY,
    })
    if (error || !allowed) return { kind: 'simple' }
    const places = await deps.places()
    const raw = await askModel({
      modelId: env.BEDROCK_MODEL_ID,
      region: env.BEDROCK_REGION,
      system: systemPrompt(deps.now, places),
      text,
      maxTokens: 200,
    })
    const filters = interpretModelOutput(raw, deps.now, places)
    return filters ? { kind: 'ai', filters } : { kind: 'simple' }
  } catch {
    return { kind: 'simple' }
  }
}
