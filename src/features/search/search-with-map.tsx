'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import type { InitialSearchData } from './initial-search'
import { MapUnavailable } from './map-unavailable'
import { SearchView, type MapSlotProps } from './search-view'

function MapSkeleton() {
  return (
    <div
      aria-hidden
      className="h-[60vh] min-h-80 w-full motion-safe:animate-pulse bg-current/10 lg:h-[calc(100vh-2rem)]"
    />
  )
}

// MapLibre touches window and WebGL: load it only in the browser with a height-reserving skeleton.
const OpportunityMap = dynamic<MapSlotProps>(
  () =>
    import('./opportunity-map').then(
      (m) => m.OpportunityMap,
      // Without this, a failed download takes the whole search down with it.
      () => MapUnavailable,
    ),
  { ssr: false, loading: MapSkeleton },
)

/** Loads the map once its slot is on or near the screen: it is paid per use, and phones start on the list. */
function MapOnView(props: MapSlotProps) {
  const slot = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (seen || !slot.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setSeen(true)
      },
      { rootMargin: '200px' },
    )
    observer.observe(slot.current)
    return () => {
      observer.disconnect()
    }
  }, [seen])
  return <div ref={slot}>{seen ? <OpportunityMap {...props} /> : <MapSkeleton />}</div>
}

export function SearchWithMap({
  title,
  notice,
  initial,
}: {
  title: ReactNode
  notice: ReactNode
  initial?: InitialSearchData | undefined
}) {
  return (
    <SearchView
      title={title}
      notice={notice}
      initial={initial}
      renderMap={(p) => <MapOnView {...p} />}
    />
  )
}
