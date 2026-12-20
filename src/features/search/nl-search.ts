import 'server-only'

import { createHash } from 'node:crypto'

import { QUERY_MAX_LENGTH } from './filters'
import { WEEKDAYS, WHEN, interpretModelOutput, type InterpretedSentence } from './interpret'
import type { Place } from './search-opportunities'

import type { BackendClient } from '@/lib/backend/browser'
import { askModel } from '@/lib/bedrock'
import { CAUSES } from '@/lib/causes'
import { todayInBogota } from '@/lib/dates'
import { parseServerEnv } from '@/lib/env'

export type NlSearchResult =
  | ({ kind: 'ai' } & InterpretedSentence)
  /** Over the limit, no model configured, or a bad answer: search the text as keywords. */
  | { kind: 'simple' }
  | { kind: 'tooLong' }

function systemPrompt(now: Date, places: Pick<Place, 'city'>[]): string {
  const today = todayInBogota(now)
  const weekday = WEEKDAYS[new Date(today).getUTCDay()] ?? ''
  return `You turn a volunteer's search sentence (Spanish or English) into JSON filters.
Today in Bogotá is ${weekday} ${today}.
Answer with ONE JSON object and nothing else, with these keys. Use null for anything the sentence does not say; never guess a date or a place:
- "cause": one of ${CAUSES.join(', ')}
- "place": the city or place named, copied as written; known cities: ${places.map((p) => p.city).join(', ') || 'none'}
- "mode": "remote" or "onsite" only when the sentence says so (from home, online, in person); otherwise null
- "when": one of ${WHEN.join(', ')} for relative days ("este sábado" is "saturday"); null for repeated days such as "los sábados" or "on Saturdays"
- "from", "to": YYYY-MM-DD, only for explicit dates or months, never before today
- "keywords": ONE string, not a list, with 2 to 4 words in SPANISH for the activity, always translated ("tutoring" is "tutorías"), without the place, the dates or words like "ayudar", "quiero" or "voluntariado"; null if only the cause is left`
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
    const sentence = interpretModelOutput(raw, deps.now, places, text)
    return sentence ? { kind: 'ai', ...sentence } : { kind: 'simple' }
  } catch {
    return { kind: 'simple' }
  }
}
