import { z } from 'zod'

const text = (min: number, max: number) => z.string().trim().min(min).max(max)

/** Blank means "not given"; anything else must be an https URL. */
const httpsUrl = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim() || undefined : v),
  z.url({ protocol: /^https$/ }).optional(),
)

export const organizationSchema = z.object({
  name: text(3, 120),
  legal_id: text(5, 30).regex(/^[0-9A-Za-z.\-]+$/),
  website: httpsUrl,
  socials: z
    .object({ instagram: httpsUrl, facebook: httpsUrl, x: httpsUrl })
    // Stored as jsonb: keep only the networks that were filled in.
    .transform((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined))),
  description: text(30, 2000),
  city: text(2, 80),
  region: text(2, 80),
})

export type OrganizationInput = z.infer<typeof organizationSchema>
