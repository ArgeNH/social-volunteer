/**
 * Rebuilds the logo's files and the app icons from brand-mark.tsx, and the Manito SVGs from
 * manito.tsx: `npx tsx scripts/brand-icons.tsx`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp' // installed by next, not listed in package.json

import { HAND_PATHS, HAND_SIZE } from '../src/components/brand-mark'
import { INK, Manito } from '../src/components/manito'

import { four, token } from './tokens'

mkdirSync('docs/brand', { recursive: true })
mkdirSync('public/icons', { recursive: true })

// Standalone files have no page around them, so CSS variables become fixed colors.
for (const pose of ['saluda', 'senala', 'celebra'] as const)
  writeFileSync(
    `docs/brand/manito-${pose}.svg`,
    renderToStaticMarkup(<Manito pose={pose} />)
      .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="520" ')
      .replaceAll('currentColor', INK)
      .replaceAll('var(--danger)', token('danger', 'light'))
      .replaceAll('var(--link)', token('link', 'light')) + '\n',
  )

const hand = (colors: string[]) => HAND_PATHS.map((d, i) => <path key={d} d={d} fill={colors[i]} />)

/** The name's outlines, so the files need no font: its letters are 136 units tall. */
const NAME = /<path[^>]* d="([^"]+)"/.exec(
  readFileSync('docs/brand/wordmark-sobre-claro.svg', 'utf8').replace(/<g.*<\/g>/s, ''),
)?.[1]

const wordmark = (colors: string[], ink: string) =>
  renderToStaticMarkup(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="-184 -160 1040 176"
      width={1040}
      height={176}
      role="img"
      aria-label="Una Mano"
    >
      <g transform="translate(-184 -160) scale(11)" shapeRendering="crispEdges">
        {hand(colors)}
      </g>
      <path fill={ink} d={NAME} />
    </svg>,
  ) + '\n'

/** The hand on its dark square: `scale` is a whole number of pixels per square, so none blurs. */
const icon = (size: number, scale: number, radius: number) =>
  renderToStaticMarkup(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${String(size)} ${String(size)}`}
      width={size}
      height={size}
    >
      <rect width={size} height={size} rx={size * radius} fill={token('background', 'dark')} />
      <g
        transform={`translate(${String((size - HAND_SIZE.width * scale) / 2)} ${String((size - HAND_SIZE.height * scale) / 2)}) scale(${String(scale)})`}
        shapeRendering="crispEdges"
      >
        {hand(four('hand', 'dark'))}
      </g>
    </svg>,
  )

const png = (svg: string) => sharp(Buffer.from(svg)).ensureAlpha().png().toBuffer()
// iOS and Android crop these themselves: square corners, no transparency.
const opaque = (svg: string) => sharp(Buffer.from(svg)).removeAlpha().png().toBuffer()

/** Packs PNG frames into an .ico: a 6-byte header, 16 bytes per frame, then the frames. */
function ico(frames: { size: number; data: Buffer }[]) {
  const head = Buffer.alloc(6 + 16 * frames.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(frames.length, 4)
  let offset = head.length
  frames.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i
    head[at] = size
    head[at + 1] = size
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(data.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...frames.map((f) => f.data)])
}

async function main() {
  const [light, dark] = [token('foreground', 'light'), token('foreground', 'dark')]
  writeFileSync('docs/brand/wordmark-sobre-claro.svg', wordmark(four('hand', 'light'), light))
  writeFileSync('docs/brand/wordmark-sobre-oscuro.svg', wordmark(four('hand', 'dark'), dark))
  writeFileSync('docs/brand/wordmark-un-color.svg', wordmark(Array<string>(4).fill(light), light))
  writeFileSync('docs/brand/icono.svg', icon(512, 21, 0.23) + '\n')
  writeFileSync(
    'src/app/favicon.ico',
    ico([
      { size: 16, data: await png(icon(16, 1, 0.15)) },
      { size: 32, data: await png(icon(32, 2, 0.15)) },
      { size: 48, data: await png(icon(48, 2, 0.15)) },
    ]),
  )
  writeFileSync('src/app/apple-icon.png', await opaque(icon(180, 7, 0)))
  writeFileSync('public/icons/icon-192.png', await png(icon(192, 8, 0.23)))
  writeFileSync('public/icons/icon-512.png', await png(icon(512, 21, 0.23)))
  // Android may leave only the middle 80 %.
  writeFileSync('public/icons/icon-maskable-512.png', await opaque(icon(512, 18, 0)))
}

void main()
