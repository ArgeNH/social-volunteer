/** Mean rating, or null when there are no Reviews. */
export function averageRating(reviews: { rating: number }[]): number | null {
  if (reviews.length === 0) return null
  return reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
}
