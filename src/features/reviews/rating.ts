/** Mean rating, or null when there are no Reviews. */
export function averageRating(reviews: { rating: number }[]): number | null {
  if (reviews.length === 0) return null
  return reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
}

/** "★★★☆☆" for a rating of 3, for sighted readers next to an sr-only text. */
export const stars = (rating: number) => '★'.repeat(rating) + '☆'.repeat(5 - rating)
