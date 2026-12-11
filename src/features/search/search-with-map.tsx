'use client'

import dynamic from 'next/dynamic'
import type { ReactNode } from 'react'

import { SearchView } from './search-view'

// MapLibre touches window and WebGL: load it only in the browser.
const OpportunityMap = dynamic(() => import('./opportunity-map').then((m) => m.OpportunityMap), {
  ssr: false,
})

export function SearchWithMap({ title, notice }: { title: ReactNode; notice: ReactNode }) {
  return <SearchView title={title} notice={notice} renderMap={(p) => <OpportunityMap {...p} />} />
}
