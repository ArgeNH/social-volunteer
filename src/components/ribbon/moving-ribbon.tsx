'use client'

import { useEffect, useRef } from 'react'

import { CELL, ribbonPainter } from './ribbon-shader'

const WAVE = 9000 // ms for one wave to go by
const FRAME = 1000 / 30 // the squares are large: more frames would not show

/**
 * The home's ribbon (DESIGN.md › Cinta). The still in CSS is its first frame: it shows until the
 * canvas starts, and stays without WebGL or with reduced motion. It only moves while on screen.
 */
export function MovingRibbon({ className }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = host.current
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    if (!el || reduced.matches) return
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;top:0;left:0;height:100%;image-rendering:pixelated'
    let painter: ReturnType<typeof ribbonPainter>
    try {
      painter = ribbonPainter(canvas, 'home')
    } catch {
      return // no WebGL: the still stays
    }
    const dark = matchMedia('(prefers-color-scheme: dark)')
    const paint = () => {
      const css = getComputedStyle(el)
      const names = ['background', 'ribbon-1', 'ribbon-2', 'ribbon-3', 'ribbon-4', 'background']
      painter.colors(names.map((name) => css.getPropertyValue(`--${name}`).trim()))
    }
    let frame = 0
    let last = 0
    let time = 0
    const draw = () => {
      const columns = Math.ceil(el.clientWidth / CELL)
      canvas.style.width = `${String(columns * CELL)}px`
      painter.draw(columns, time / WAVE)
    }
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (now - last < FRAME - 4) return // the screen's own timing varies a little
      time += Math.min(now - last, 100)
      last = now
      draw()
    }
    const seen = new IntersectionObserver((entries) => {
      cancelAnimationFrame(frame)
      if (entries.at(-1)?.isIntersecting) frame = requestAnimationFrame(tick)
    })
    const resized = new ResizeObserver(draw)
    const recolour = () => {
      paint()
      draw()
    }
    const stop = () => {
      cancelAnimationFrame(frame)
      seen.disconnect()
      resized.disconnect()
      dark.removeEventListener('change', recolour)
      reduced.removeEventListener('change', stop)
      canvas.removeEventListener('webglcontextlost', stop)
      canvas.remove()
      painter.lose()
    }
    recolour()
    el.append(canvas)
    seen.observe(el)
    resized.observe(el)
    dark.addEventListener('change', recolour)
    reduced.addEventListener('change', stop)
    canvas.addEventListener('webglcontextlost', stop)
    return stop
  }, [])

  return <div ref={host} aria-hidden="true" className={`ribbon ribbon-home ${className ?? ''}`} />
}
