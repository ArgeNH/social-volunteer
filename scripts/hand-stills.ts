/**
 * Rebuilds the stills of the home's 3D hands (DESIGN.md › Las manos) from hands-scene.ts. Run it
 * when the scene changes: `npx tsx scripts/hand-stills.ts`. Needs `npx playwright install chromium`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'

import { chromium } from '@playwright/test'
import { build } from 'esbuild' // installed by tsx, not listed in package.json

const OUT = 'src/features/landing/stills'

// Runs in the page: one arm at a time, in its first pose, seen by the camera of the home.
const PAGE = `
import { RAISED, REST, STILL } from './src/features/landing/hand-frame'
import { aimCamera, buildHands, handGeometry, poseArm } from './src/features/landing/hands-scene'
import { CAUSES } from './src/lib/causes'

const SCALE = 2.4 // pixels per unit: twice the largest size on screen
const VIEW = 360 // units from the floor to the top of the canvas
const width = STILL.width * SCALE
const height = (STILL.top - STILL.bottom) * SCALE
const { canvas, renderer, scene, camera, arms } = buildHands(handGeometry())
renderer.setPixelRatio(1)
renderer.setSize(width, height, false)
camera.aspect = STILL.width / VIEW
aimCamera(camera, VIEW)
const draw = (a, i) => {
  for (const other of arms) other.root.visible = other === a
  // Half way between resting and raised: one still does for both.
  a.root.position.y = (REST[i] + RAISED) / 2
  poseArm(a, 0)
  const above = (VIEW - a.root.position.y - STILL.top) * SCALE
  camera.setViewOffset(width, VIEW * SCALE, 0, above, width, height)
  renderer.clear()
  renderer.render(scene, camera)
  const corner = new Uint8Array(4)
  const gl = renderer.getContext()
  gl.readPixels(0, height - 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, corner)
  return [CAUSES[i], canvas.toDataURL('image/webp', 0.85), corner[3] === 0]
}
draw(arms[0], 0) // the very first render comes out on black
window.stills = arms.map(draw)
`

async function main() {
  const { outputFiles } = await build({
    stdin: { contents: PAGE, resolveDir: process.cwd(), loader: 'js' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
  })
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.addScriptTag({ content: outputFiles[0]?.text ?? '' })
  const stills = await page.evaluate(
    () => (window as unknown as { stills: [cause: string, url: string, clear: boolean][] }).stills,
  )
  await browser.close()
  mkdirSync(OUT, { recursive: true })
  for (const [cause, url, clear] of stills) {
    if (!clear) throw new Error(`${cause}: the background is not transparent`)
    if (!url.startsWith('data:image/webp;base64,'))
      throw new Error('This browser cannot write WebP')
    const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
    writeFileSync(`${OUT}/${cause}.webp`, bytes)
    console.log(cause, `${(bytes.length / 1024).toFixed(1)} KB`)
  }
}

main().catch((e: unknown) => {
  console.error(e)
  process.exitCode = 1
})
