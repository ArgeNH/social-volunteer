'use client'

import { useEffect, useRef, useState } from 'react'

import { Manito, type ManitoPose } from './manito'

const loadScene = () => import('./manito-scene')

/** Fetches the 3D ahead of time, so a confirmation can open with it. */
export function preloadManito3d() {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) loadScene().catch(() => undefined)
}

/** Resolves once the page has loaded and the browser is idle, so the 3D never delays it. */
async function pageIdle() {
  if (document.readyState !== 'complete')
    await new Promise((done) => {
      window.addEventListener('load', done, { once: true })
    })
  // Safari has no requestIdleCallback.
  await new Promise((done) => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(done, { timeout: 2000 })
    else setTimeout(done, 200)
  })
}

/**
 * Manito in 3D (DESIGN.md › Mascota). The flat drawing is rendered first and stays without WebGL,
 * with reduced motion, or if the 3D fails. `eager` skips the wait for the page to be idle.
 */
export function Manito3d({
  pose,
  className,
  eager = false,
}: {
  pose: ManitoPose
  className?: string
  eager?: boolean
}) {
  const host = useRef<HTMLSpanElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const el = host.current
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    if (!el || reduced.matches) return
    let stopped = false
    let unmount: (() => void) | undefined
    const stop = () => {
      stopped = true
      near.disconnect()
      reduced.removeEventListener('change', stop)
      unmount?.()
      setReady(false)
    }
    const start = async () => {
      if (!eager) await pageIdle()
      if (stopped) return
      const { mountManito } = await loadScene()

      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- stop() may run while it loads.
      if (stopped) return
      unmount = mountManito(el, pose, {
        onReady: () => {
          setReady(true)
        },
        onLost: stop,
      })
    }
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        near.disconnect()
        start().catch(stop) // no WebGL or no network: the flat one stays
      },
      { rootMargin: '300px' },
    )
    near.observe(el)
    reduced.addEventListener('change', stop)
    return stop
  }, [pose, eager])

  return (
    <span
      ref={host}
      aria-hidden="true"
      className={`relative block touch-pan-y select-none ${ready ? 'cursor-grab active:cursor-grabbing' : ''} ${className ?? ''}`}
    >
      <Manito pose={pose} className={`block w-full ${ready ? 'invisible' : ''}`} />
    </span>
  )
}
