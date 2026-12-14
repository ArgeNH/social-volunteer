import { z } from 'zod'

import { INCLUDES } from './schema'

import { WEEKDAYS, WHEN, modelJson, resolveWhen } from '@/features/search/interpret'
import { CAUSES, type Cause } from '@/lib/causes'
import { todayInBogota } from '@/lib/dates'

export const IMPORT_MAX_LENGTH = 8000

const text = (max: number) =>
  z
    .string()
    .trim()
    .transform((s) => s.slice(0, max) || null)
    .nullish()
    .catch(null)
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .nullish()
  .catch(null)

/** What the model is asked to answer; any field it gets wrong is dropped on its own. */
const modelOutput = z.object({
  title: text(120),
  description: text(4000),
  cause: z.enum(CAUSES).nullish().catch(null),
  city: text(80),
  address: text(200),
  date: z.string().nullish().catch(null),
  when: z.enum(WHEN).nullish().catch(null),
  weekdays: z.array(z.string()).nullish().catch(null),
  start: time,
  end: time,
  min_age: z.number().int().min(18).max(99).nullish().catch(null),
  skills: z.array(z.string()).nullish().catch(null),
  languages: z.array(z.string()).nullish().catch(null),
  includes: z.record(z.string(), z.unknown()).nullish().catch(null),
  contact: text(200),
})

// Form field names, in form order, that the import fills or marks to review.
const FIELDS = [
  'title',
  'description',
  'cause',
  'city',
  'address',
  'date',
  'weekdays',
  'start',
  'end',
  'min_age',
  'skills',
  'languages',
  'includes',
  'contact',
]

export interface ImportedOpportunity {
  values: {
    title?: string
    description?: string
    cause?: Cause
    city?: string
    address?: string
    schedule_type?: 'one_off' | 'recurring'
    date?: string
    weekdays?: number[]
    start?: string
    end?: string
    min_age?: number
    skills: string[]
    languages: string[]
    includes: Record<(typeof INCLUDES)[number], boolean>
    contact?: string
  }
  /** Form field names the organization must fill in or double-check. */
  review: string[]
}

/** A full date, or a month and day taken as its next occurrence; null when past or invalid. */
function resolveDate(date: string, today: string): string | null {
  if (/^\d{2}-\d{2}$/.test(date)) {
    const thisYear = `${today.slice(0, 4)}-${date}`
    date = thisYear < today ? `${String(Number(today.slice(0, 4)) + 1)}-${date}` : thisYear
  }
  return z.iso.date().safeParse(date).success && date >= today ? date : null
}

/**
 * Turns the model's raw answer about a pasted call for volunteers into the new Voluntariado form
 * input. `now` gives today in Bogotá, which relative dates count from. Null when the answer is not JSON: the organization then fills the form by hand.
 */
export function importModelOutput(raw: string, now: Date): ImportedOpportunity | null {
  const r = modelOutput.safeParse(modelJson(raw))
  if (!r.success) return null
  const o = r.data

  const values: ImportedOpportunity['values'] = {
    skills: (o.skills ?? [])
      .map((s) => s.trim())
      .filter((s) => s && s.length <= 60)
      .slice(0, 10),
    languages: [...new Set((o.languages ?? []).map((l) => l.trim().toLowerCase()))].filter((l) =>
      /^[a-z]{2}$/.test(l),
    ),
    includes: Object.fromEntries(INCLUDES.map((k) => [k, o.includes?.[k] === true])) as Record<
      (typeof INCLUDES)[number],
      boolean
    >,
  }
  for (const k of ['title', 'description', 'cause', 'city', 'address', 'start'] as const)
    if (o[k]) Object.assign(values, { [k]: o[k] })
  if (o.end && !(o.start && o.end <= o.start)) values.end = o.end

  const today = todayInBogota(now)
  const weekdays = [
    ...new Set((o.weekdays ?? []).map((d) => WEEKDAYS.indexOf(d.toLowerCase()))),
  ].filter((d) => d >= 0)
  const explicitDate = o.date ? resolveDate(o.date, today) : null
  const relativeDate = o.when ? resolveWhen(o.when, today)[0] : null
  const date = explicitDate ?? relativeDate
  const dateConflict = Boolean(explicitDate && relativeDate && explicitDate !== relativeDate)
  if (weekdays.length) Object.assign(values, { schedule_type: 'recurring', weekdays })
  else if (date) Object.assign(values, { schedule_type: 'one_off', date })
  if (o.min_age) values.min_age = o.min_age
  if (o.contact) values.contact = o.contact
  const v = values as Record<string, unknown>
  const missing = (k: string) => v[k] === undefined || (Array.isArray(v[k]) && !v[k].length)
  const review = FIELDS.filter((k) =>
    k === 'date'
      ? !values.schedule_type || (values.schedule_type === 'one_off' && dateConflict)
      : k === 'weekdays'
        ? !values.schedule_type
        : k === 'includes'
          ? !INCLUDES.some((i) => o.includes?.[i] === true)
          : missing(k),
  )
  return { values, review }
}
