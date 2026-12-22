'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import type { InitialSearchData } from './initial-search'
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
const OpportunityMap = dynamic(() => import('./opportunity-map').then((m) => m.OpportunityMap), {
  ssr: false,
  loading: MapSkeleton,
})

/** Loads the map once its place is on screen: every map is paid for, and phones start on the list. */
function MapOnView(props: MapSlotProps) {
  const place = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (seen || !place.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setSeen(true)
      },
      { rootMargin: '200px' },
    )
    observer.observe(place.current)
    return () => {
      observer.disconnect()
    }
  }, [seen])
  return <div ref={place}>{seen ? <OpportunityMap {...props} /> : <MapSkeleton />}</div>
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
