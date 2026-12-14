import { z } from 'zod'

const publicSchema = z.object({
  AMPLIFY_BACKEND_URL: z.url(),
  AMPLIFY_BACKEND_PUBLISHABLE_KEY: z.string().min(1),
  // Amazon Location API key, public by design (restricted to the app's domains). Empty: no map.
  LOCATION_API_KEY: z.string().default(''),
})

export type PublicEnv = z.infer<typeof publicSchema>

export function parsePublicEnv(src: Record<string, string | undefined>): PublicEnv {
  return publicSchema.parse(src)
}

let cached: PublicEnv | undefined

// Parsed on first access, not at import, so `next build` works without the vars.
export const publicEnv: PublicEnv = {
  get AMPLIFY_BACKEND_URL() {
    return load().AMPLIFY_BACKEND_URL
  },
  get AMPLIFY_BACKEND_PUBLISHABLE_KEY() {
    return load().AMPLIFY_BACKEND_PUBLISHABLE_KEY
  },
  get LOCATION_API_KEY() {
    return load().LOCATION_API_KEY
  },
}

function load(): PublicEnv {
  // Literal property access so Next inlines the values into the browser bundle.
  cached ??= parsePublicEnv({
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    LOCATION_API_KEY: process.env.LOCATION_API_KEY,
  })
  return cached
}

const siteUrlSchema = z.url().default('http://localhost:3000')

const serverSchema = z
  .object({
    EMAIL_FROM: z.string().min(1).default('Una Mano <no-reply@social-volunteer.argenh.dev>'),
    // Canonical origin for SEO metadata, sitemaps, and emails; never derived from request headers.
    SITE_URL: siteUrlSchema,
    EMAIL_TRANSPORT: z.enum(['smtp', 'log']).default('log'),
    APP_SMTP_USERNAME: z.string().min(1).optional(),
    APP_SMTP_PASSWORD: z.string().min(1).optional(),
    // Optional here: only the reminders job requires it, and it rejects when missing.
    JOB_SECRET: z.string().min(1).optional(),
    // Set by the Amplify `bedrock` integration (pinned with --arn). Unset: searches stay simple.
    BEDROCK_MODEL_ID: z.string().min(1).optional(),
    BEDROCK_REGION: z.string().min(1).optional(),
    NL_SEARCH_LIMIT_PER_IP_HOUR: z.coerce.number().int().min(0).default(20),
    NL_SEARCH_LIMIT_PER_DAY: z.coerce.number().int().min(0).default(500),
    IMPORT_LIMIT_PER_ORG_DAY: z.coerce.number().int().min(0).default(20),
  })
  .refine((e) => e.EMAIL_TRANSPORT !== 'smtp' || (e.APP_SMTP_USERNAME && e.APP_SMTP_PASSWORD), {
    error: 'APP_SMTP_USERNAME and APP_SMTP_PASSWORD are required when EMAIL_TRANSPORT=smtp',
  })

export type ServerEnv = z.infer<typeof serverSchema>

export function parseServerEnv(src: Record<string, string | undefined>): ServerEnv {
  return serverSchema.parse(src)
}

export function normalizeOrigin(siteUrl: string): string {
  return siteUrl.replace(/\/+$/, '')
}

export function getSiteUrl(src: Record<string, string | undefined> = process.env): string {
  return normalizeOrigin(siteUrlSchema.parse(src.SITE_URL))
}
