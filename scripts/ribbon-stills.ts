/**
 * Rebuilds the images of the ribbon (DESIGN.md › Cinta) with its own shader: the first frame that CSS
 * shows and the background of the share image, with two of the 3D hands. Run it when the shader, its
 * colours or the hands' stills change: `npx tsx scripts/ribbon-stills.ts`. Needs
 * `npx playwright install chromium`.
 */
import { readFileSync, writeFileSync } from 'node:fs'

import { chromium } from '@playwright/test'
import { build } from 'esbuild' // installed by tsx, not listed in package.json

import { four, token } from './tokens'

const PAGE = `
import { CELL, SHAPES, TILE, ribbonPainter } from './src/components/ribbon/ribbon-shader'

const still = (shape, colors, columns = TILE) => {
  const canvas = document.createElement('canvas')
  const painter = ribbonPainter(canvas, shape)
  painter.colors(colors)
  painter.draw(columns, 0)
  return canvas
}
window.still = (shape, colors) => still(shape, colors).toDataURL('image/webp', 1)
window.share = async (colors, hands) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 })
  const c = canvas.getContext('2d')
  c.fillStyle = colors[0]
  c.fillRect(0, 0, 1200, 630)
  c.imageSmoothingEnabled = false
  const ribbon = still('home', colors, Math.ceil(1200 / CELL))
  c.drawImage(ribbon, 0, 340, ribbon.width * CELL, SHAPES.home.rows * CELL)
  c.imageSmoothingEnabled = true
  for (const [src, x, y] of hands) {
    const hand = Object.assign(new Image(), { src })
    await hand.decode()
    c.drawImage(hand, x, y, 214, (214 * hand.height) / hand.width)
  }
  return canvas.toDataURL('image/png')
}
`

async function main() {
  const { outputFiles } = await build({
    stdin: { contents: PAGE, resolveDir: process.cwd(), loader: 'js' },
    bundle: true,
    write: false,
    format: 'iife',
  })
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.addScriptTag({ content: outputFiles[0]?.text ?? '' })
  const save = async (path: string, call: string, ...args: unknown[]) => {
    const url = await page.evaluate(`window.${call}(...${JSON.stringify(args)})`)
    const bytes = Buffer.from(String(url).split(',')[1] ?? '', 'base64')
    writeFileSync(path, bytes)
    console.log(path, `${(bytes.length / 1024).toFixed(1)} KB`)
  }
  const list = (mode: 'light' | 'dark') => {
    const ground = token('background', mode)
    return [ground, ...four('ribbon', mode), ground]
  }
  for (const shape of ['home', 'page'])
    for (const mode of ['light', 'dark'] as const)
      await save(`src/components/ribbon/${shape}-${mode}.webp`, 'still', shape, list(mode))

  const hand = (cause: string, x: number, y: number) => {
    const bytes = readFileSync(`src/features/landing/stills/${cause}.webp`)
    return [`data:image/webp;base64,${bytes.toString('base64')}`, x, y]
  }
  await save('assets/share-background.png', 'share', list('dark'), [
    hand('education', 818, 312),
    hand('animals', 976, 232),
  ])
  await browser.close()
}

main().catch((e: unknown) => {
  console.error(e)
  process.exitCode = 1
})
