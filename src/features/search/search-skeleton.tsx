import type { ReactNode } from 'react'

import { PageShell } from '@/components/page-shell'
import { CAUSES } from '@/lib/causes'

/** Height-reserving fallback for the search Suspense boundary to prevent CLS. */
export function SearchSkeleton({ title, notice }: { title: ReactNode; notice: ReactNode }) {
  return (
    <PageShell
      title={title}
      band={
        <div className="flex flex-col gap-4" aria-hidden>
          <p className="max-w-prose text-sm">{notice}</p>
          <div className="flex flex-wrap items-center gap-4">
            <div className="h-11 w-36 motion-safe:animate-pulse rounded-xl bg-card" />
            <div className="h-5 w-24 motion-safe:animate-pulse rounded bg-card" />
          </div>
          <div className="h-[104px] motion-safe:animate-pulse rounded-xl bg-card md:h-12" />
          {/* The cause chips. This width makes them wrap into as many lines as the real ones. */}
          <div className="flex gap-2 overflow-hidden sm:flex-wrap">
            {['all', ...CAUSES].map((c) => (
              <div
                key={c}
                className="h-10 w-36 flex-none motion-safe:animate-pulse rounded-xl bg-card"
              />
            ))}
          </div>
          {/* The folded filters' button on phones; from sm up, the filter panel at each width. */}
          <div className="h-11 w-28 motion-safe:animate-pulse rounded-xl bg-card sm:h-[264px] sm:w-auto sm:leaf sm:bg-card md:h-[216px] lg:h-[146px]" />
        </div>
      }
    >
      <div
        className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-start"
        aria-busy="true"
        aria-hidden
      >
        <section className="flex flex-col gap-4">
          <div className="flex min-h-12 items-center">
            <div className="h-6 w-40 motion-safe:animate-pulse rounded bg-card" />
          </div>
          <ul className="flex flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <li key={i} className="h-32 motion-safe:animate-pulse leaf bg-current/10" />
            ))}
          </ul>
        </section>
        <div className="hidden overflow-hidden leaf lg:sticky lg:top-4 lg:block">
          <div className="h-[60vh] min-h-80 w-full motion-safe:animate-pulse bg-current/10 lg:h-[calc(100vh-2rem)]" />
        </div>
      </div>
    </PageShell>
  )
}
