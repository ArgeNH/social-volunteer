'use client'

import dynamic from 'next/dynamic'
import type { ReactNode } from 'react'

import type { InitialSearchData } from './initial-search'
import { SearchView } from './search-view'

// MapLibre touches window and WebGL: load it only in the browser with a height-reserving skeleton.
const OpportunityMap = dynamic(() => import('./opportunity-map').then((m) => m.OpportunityMap), {
  ssr: false,
  loading: () => (
    <div
      aria-hidden
      className="h-[60vh] min-h-80 w-full motion-safe:animate-pulse rounded border border-current/20 bg-current/10 lg:h-[calc(100vh-2rem)]"
    />
  ),
})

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
      renderMap={(p) => <OpportunityMap {...p} />}
    />
  )
}
