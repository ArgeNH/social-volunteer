import { z } from 'zod'

import { CAUSES } from '@/lib/causes'

export const INCLUDES = ['transport', 'food', 'certificate'] as const

/** Blank means "not given". */
const blank = (v: unknown) => (typeof v === 'string' ? v.trim() || undefined : v)
const optText = (max: number) =>
  z.preprocess(blank, z.string().max(max).optional()).transform((v) => v ?? null)
const coord = (limit: number) =>
  z.preprocess(blank, z.coerce.number().min(-limit).max(limit).optional())
const list = (item: z.ZodString) =>
  z
    .string()
    .transform((s) =>
      s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    )
    .pipe(z.array(item).max(10))
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const spots = z.coerce.number().int().min(1).max(500)

const scheduleSchema = z
  .discriminatedUnion('type', [
    z.object({ type: z.literal('one_off'), date: z.iso.date(), start: time, end: time, spots }),
    z.object({
      type: z.literal('recurring'),
      weekdays: z.array(z.coerce.number().int().min(0).max(6)).min(1).max(7),
      start: time,
      end: time,
      spots,
    }),
  ])
  .refine((s) => s.end > s.start, { path: ['end'] })

export const opportunitySchema = z
  .object({
    title: z.string().trim().min(5).max(120),
    description: z.string().trim().min(30).max(4000),
    cause: z.enum(CAUSES),
    is_remote: z.boolean(),
    address: optText(200),
    city: optText(80),
    region: optText(80),
    lat: coord(90),
    lng: coord(180),
    duration_hours: z.coerce.number().positive().max(999.9),
    min_age: z.coerce.number().int().min(18).max(99),
    skills: list(z.string().max(60)),
    languages: list(z.string().regex(/^[a-z]{2}$/)).pipe(z.array(z.string()).min(1)),
    includes: z.object({ transport: z.boolean(), food: z.boolean(), certificate: z.boolean() }),
    contact: optText(200),
    auto_approve: z.boolean(),
    schedule: scheduleSchema,
  })
  .superRefine((o, ctx) => {
    if (!o.is_remote && (o.lat === undefined || o.lng === undefined))
      ctx.addIssue({ code: 'custom', path: ['lat'], message: 'pin' })
  })
  // A remote opportunity has no place; drop a pin left over from before switching.
  .transform(({ lat, lng, ...o }) =>
    o.is_remote ? { ...o, lat: null, lng: null } : { ...o, lat: lat ?? null, lng: lng ?? null },
  )

export type OpportunityInput = z.infer<typeof opportunitySchema>

export function parseOpportunity(form: FormData) {
  const str = (key: string) => {
    const v = form.get(key)
    return typeof v === 'string' ? v : ''
  }
  const on = (key: string) => form.get(key) === 'on'
  const picked = form.getAll('includes')
  const common = { start: str('start'), end: str('end'), spots: str('spots') }
  return opportunitySchema.safeParse({
    title: str('title'),
    description: str('description'),
    cause: str('cause'),
    is_remote: on('is_remote'),
    address: str('address'),
    city: str('city'),
    region: str('region'),
    lat: str('lat'),
    lng: str('lng'),
    duration_hours: str('duration_hours'),
    min_age: str('min_age'),
    skills: str('skills'),
    languages: str('languages').toLowerCase(),
    includes: Object.fromEntries(INCLUDES.map((k) => [k, picked.includes(k)])),
    contact: str('contact'),
    auto_approve: on('auto_approve'),
    schedule:
      str('schedule_type') === 'recurring'
        ? { type: 'recurring', weekdays: form.getAll('weekdays'), ...common }
        : { type: 'one_off', date: str('date'), ...common },
  })
}
