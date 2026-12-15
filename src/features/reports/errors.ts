import { isDuplicateError } from '@/lib/backend/errors'

export type ReportErrorResult = 'duplicate' | 'error'

export function reportErrorResult(error: { code?: string | null }): ReportErrorResult {
  return isDuplicateError(error) ? 'duplicate' : 'error'
}
