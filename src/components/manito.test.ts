import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Manito, type ManitoPose } from './manito'
import { Manito3d } from './manito-3d'

const POSES: ManitoPose[] = ['saluda', 'senala', 'celebra']

describe('Manito', () => {
  it.each(POSES)('renders the %s pose as a decorative svg', (pose) => {
    const html = renderToStaticMarkup(createElement(Manito, { pose, className: 'w-40' }))
    expect(html.startsWith('<svg')).toBe(true)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain(`m-${pose}`)
    expect(html).toContain('w-40')
    // Decorative: the message lives in HTML beside it, so the svg carries no text.
    expect(html.replace(/<[^>]+>/g, '')).toBe('')
  })

  it('draws each pose differently', () => {
    const [a, b, c] = POSES.map((pose) => renderToStaticMarkup(createElement(Manito, { pose })))
    expect(new Set([a, b, c]).size).toBe(3)
  })
})

describe('Manito3d', () => {
  it('server-renders the flat drawing, visible and decorative', () => {
    const html = renderToStaticMarkup(createElement(Manito3d, { pose: 'saluda' }))
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('m-saluda')
    expect(html).not.toContain('invisible')
  })
})
