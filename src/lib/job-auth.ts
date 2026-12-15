import { timingSafeEqual } from 'node:crypto'

/** Constant-time check for the shared `x-job-secret` header on scheduled job endpoints. */
export function isAuthorizedJobRequest(
  request: Request,
  secret: string = process.env.JOB_SECRET ?? '',
): boolean {
  const expected = Buffer.from(secret)
  const given = Buffer.from(request.headers.get('x-job-secret') ?? '')
  // Unset or empty secret means the job is not configured: always unauthorized.
  return expected.length > 0 && given.length === expected.length && timingSafeEqual(given, expected)
}
