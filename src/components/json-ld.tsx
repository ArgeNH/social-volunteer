import { serializeJsonLd, type JsonLdDocument } from '@/lib/json-ld'

export function JsonLd({ data }: { data: JsonLdDocument | null }) {
  if (!data) return null
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  )
}
