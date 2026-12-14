/** Ids of the rows that carry the Certificate button: the first date with confirmed hours of each Voluntariado. */
export function certificateRowIds(
  rows: { id: string; opportunityId: string; status: string; hours: number | null }[],
): Set<string> {
  const withHours = rows.filter((r) => r.status === 'approved' && r.hours !== null && r.hours > 0)
  return new Set(
    withHours
      .filter((r, i) => withHours.findIndex((o) => o.opportunityId === r.opportunityId) === i)
      .map((r) => r.id),
  )
}
