'use client'

import dynamic from 'next/dynamic'

import { SearchView } from './search-view'

// MapLibre touches window and WebGL: load it only in the browser.
const OpportunityMap = dynamic(() => import('./opportunity-map').then((m) => m.OpportunityMap), {
  ssr: false,
})

export function SearchWithMap() {
  return <SearchView renderMap={(p) => <OpportunityMap {...p} />} />
}
