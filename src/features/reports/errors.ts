export type ReportErrorResult = 'duplicate' | 'error'

export function reportErrorResult(error: { code?: string | null }): ReportErrorResult {
  return error.code === '23505' || error.code === 'WRITE_CONFLICT' ? 'duplicate' : 'error'
}
