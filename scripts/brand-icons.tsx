/** Rebuilds the app icons and the Manito SVGs from manito.tsx: `npx tsx scripts/brand-icons.tsx`. */
import { mkdirSync, writeFileSync } from 'node:fs'

import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp' // installed by next, not listed in package.json

import { INK, Manito, n, POSES, SUN } from '../src/components/manito'
import { OG_PALETTE } from '../src/lib/og-card'

const { pink: PINK } = OG_PALETTE
// --link and --danger, light theme
const LINK = '#3346c9'
const DANGER = '#c4231a'

mkdirSync('docs/brand', { recursive: true })
mkdirSync('public/icons', { recursive: true })

// Standalone files have no page around them, so CSS variables become fixed colors.
for (const pose of ['saluda', 'senala', 'celebra'] as const)
  writeFileSync(
    `docs/brand/manito-${pose}.svg`,
    renderToStaticMarkup(<Manito pose={pose} />)
      .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="520" ')
      .replaceAll('currentColor', INK)
      .replaceAll('var(--danger)', DANGER)
      .replaceAll('var(--link)', LINK) + '\n',
  )

/** The open hand; `small` drops the mouth, eye highlights and cuff. */
function hand(strokeWidth: number, small: boolean) {
  const line = { stroke: INK, strokeWidth }
  const finger = (x: number, len: number, angle: number, width = 18, base = 112) => (
    <rect
      key={x}
      x={x - width / 2}
      y={base - len}
      width={width}
      height={len + 28}
      rx={width / 2}
      transform={n`rotate(${angle} ${x} ${base + 16})`}
      fill={SUN}
      {...line}
    />
  )
  const { thumb, fingers } = POSES.celebra
  return (
    <>
      {finger(104, thumb[0], thumb[1], 19, 150)}
      {fingers.map(([len, angle], i) => finger(118 + 18 * i, len, angle))}
      <rect x={124} y={190} width={52} height={150} fill={LINK} {...line} />
      <rect x={102} y={104} width={96} height={92} rx={36} fill={SUN} {...line} />
      <circle cx={133} cy={146} r={small ? 9 : 7} fill={INK} />
      <circle cx={167} cy={146} r={small ? 9 : 7} fill={INK} />
      {!small && (
        <>
          <circle cx={135.5} cy={143.5} r={2.4} fill="#fff" />
          <circle cx={169.5} cy={143.5} r={2.4} fill="#fff" />
          <path
            d="M136 164q14 13 28 0"
            fill="none"
            stroke={INK}
            strokeWidth={6}
            strokeLinecap="round"
          />
          <rect x={112} y={190} width={76} height={24} rx={10} fill={LINK} {...line} />
        </>
      )}
    </>
  )
}

function icon(o: { scale: number; top: number; radius: number; stroke: number; small?: boolean }) {
  return renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width={512} height={512}>
      <clipPath id="t">
        <rect width={512} height={512} rx={o.radius} />
      </clipPath>
      <g clipPath="url(#t)">
        <rect width={512} height={512} fill={PINK} />
        <g
          transform={n`translate(${256 - 130 * o.scale} ${o.top - 46 * o.scale}) scale(${o.scale})`}
        >
          {hand(o.stroke, o.small ?? false)}
        </g>
      </g>
    </svg>,
  )
}

// 16 px: drawn on the pixel grid, because the hand above blurs at that size.
const tiny = renderToStaticMarkup(
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width={16} height={16}>
    <rect width={16} height={16} rx={3} fill={PINK} />
    <g fill={SUN}>
      <rect x={4} y={3} width={2} height={8} rx={1} />
      <rect x={7} y={2} width={2} height={8} rx={1} />
      <rect x={10} y={2} width={2} height={8} rx={1} />
      <rect x={13} y={3} width={2} height={8} rx={1} />
      <rect x={1} y={8} width={5} height={2} rx={1} />
      <rect x={4} y={7} width={11} height={7} rx={2} />
    </g>
    <path d="M6 9h2v2h-2zM11 9h2v2h-2z" fill={INK} />
  </svg>,
)

const large = icon({ scale: 2.45, top: 44, radius: 112, stroke: 5 })
const small = icon({ scale: 2.75, top: 22, radius: 96, stroke: 7, small: true })
const png = (svg: string, size: number) =>
  sharp(Buffer.from(svg), { density: 288 }).resize(size, size).ensureAlpha().png().toBuffer()
// iOS and Android crop these themselves: square corners, no transparency.
const opaque = (svg: string, size: number) =>
  sharp(Buffer.from(svg), { density: 288 }).resize(size, size).removeAlpha().png().toBuffer()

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
  writeFileSync('docs/brand/icono.svg', large + '\n')
  writeFileSync(
    'src/app/favicon.ico',
    ico([
      { size: 16, data: await png(tiny, 16) },
      { size: 32, data: await png(small, 32) },
      { size: 48, data: await png(large, 48) },
    ]),
  )
  writeFileSync(
    'src/app/apple-icon.png',
    await opaque(icon({ scale: 2.3, top: 62, radius: 0, stroke: 5 }), 180),
  )
  writeFileSync('public/icons/icon-192.png', await png(large, 192))
  writeFileSync('public/icons/icon-512.png', await png(large, 512))
  writeFileSync(
    'public/icons/icon-maskable-512.png',
    await opaque(icon({ scale: 2, top: 88, radius: 0, stroke: 5 }), 512),
  )
}

void main()
