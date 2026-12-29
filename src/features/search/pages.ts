export const PAGE_SIZE = 12

/** The page the address asks for: 1 when it is missing or not a positive whole number. */
export function parsePage(params: URLSearchParams): number {
  const raw = params.get('page') ?? ''
  return /^[1-9]\d*$/.test(raw) ? Number(raw) : 1
}

export const pageCount = (total: number): number => Math.max(1, Math.ceil(total / PAGE_SIZE))

/** A page past the end is the last one. */
export const clampPage = (page: number, total: number): number => Math.min(page, pageCount(total))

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
