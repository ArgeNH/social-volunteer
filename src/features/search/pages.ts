import { z } from 'zod'

const PAGE_SIZE = 12

const pageNumber = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .catch(1)

/** The page the address asks for: 1 when it is missing or not a positive whole number. */
export const parsePage = (params: URLSearchParams): number => pageNumber.parse(params.get('page'))

export const pageCount = (total: number): number => Math.max(1, Math.ceil(total / PAGE_SIZE))

/** A page past the end is the last one. */
export const clampPage = (page: number, total: number): number => Math.min(page, pageCount(total))

/** The rows of one page. */
export const pageRows = <T>(rows: T[], page: number): T[] =>
  rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

/** The page that holds the row at `index`. */
export const pageOfRow = (index: number): number => Math.floor(index / PAGE_SIZE) + 1

/** `query` holds the filters only: the page is not one of them. */
export function searchUrl(pathname: string, query: string, page: number): string {
  const qs = [query, page > 1 && `page=${String(page)}`].filter(Boolean).join('&')
  return qs ? `${pathname}?${qs}` : pathname
}

/** The numbers to show, `null` for a gap: at most 5, which fit in one row on a phone. */
export function pageSlots(page: number, count: number): (number | null)[] {
  if (count <= 5) return Array.from({ length: count }, (_, i) => i + 1)
  if (page <= 3) return [1, 2, 3, null, count]
  if (page >= count - 2) return [1, null, count - 2, count - 1, count]
  return [1, null, page, null, count]
}
