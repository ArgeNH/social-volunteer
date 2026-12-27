/** True when a Postgres or Data API error indicates a unique constraint violation. */
export function isDuplicateError(error: { code?: string | null } | null | undefined): boolean {
  return error?.code === '23505' || error?.code === 'WRITE_CONFLICT'
}
