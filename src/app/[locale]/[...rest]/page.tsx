import { notFound } from 'next/navigation'

/** Next.js ignores `[locale]/not-found.tsx` for unmatched URLs, so this route claims them. */
export default function UnmatchedPage() {
  notFound()
}
