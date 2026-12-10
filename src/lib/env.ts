import { z } from 'zod'

const publicSchema = z.object({
  AMPLIFY_BACKEND_URL: z.url(),
  AMPLIFY_BACKEND_PUBLISHABLE_KEY: z.string().min(1),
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
}

function load(): PublicEnv {
  // Literal property access so Next inlines the values into the browser bundle.
  cached ??= parsePublicEnv({
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  })
  return cached
}
