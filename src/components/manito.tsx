/** Manito, the brand mascot (DESIGN.md › Mascota). Decorative: put the message in HTML beside it. */

export type ManitoPose = 'saluda' | 'senala' | 'celebra'

export const SUN = '#ffd21f'
export const INK = '#141833'
const outline = { stroke: INK, strokeWidth: 3.5 }

// Finger lengths and angles, thumb [length, angle], whole-hand tilt and mouth per pose.
export const POSES: Record<
  ManitoPose,
  {
    fingers: [number, number][]
    thumb: [number, number]
    tilt: number
    mouth: 'smile' | 'grin' | 'open'
  }
> = {
  saluda: {
    fingers: [
      [46, -14],
      [54, -5],
      [52, 4],
      [44, 13],
    ],
    thumb: [38, -48],
    tilt: -8,
    mouth: 'smile',
  },
  senala: {
    fingers: [
      [64, 0],
      [16, 6],
      [14, 8],
      [12, 10],
    ],
    thumb: [24, -28],
    tilt: 28,
    mouth: 'grin',
  },
  celebra: {
    fingers: [
      [48, -24],
      [56, -9],
      [54, 6],
      [46, 22],
    ],
    thumb: [40, -72],
    tilt: 0,
    mouth: 'open',
  },
}

// Builds SVG attribute strings from numbers (tagged, so numbers need no String()).
export const n = (parts: TemplateStringsArray, ...values: number[]) =>
  String.raw({ raw: parts }, ...values)

function Finger({
  x,
  len,
  angle,
  width = 18,
  base = 112,
}: {
  x: number
  len: number
  angle: number
  width?: number
  base?: number
}) {
  return (
    <g transform={n`rotate(${angle} ${x} ${base + 16})`}>
      <rect
        x={x - width / 2}
        y={base - len}
        width={width}
        height={len + 28}
        rx={width / 2}
        fill={SUN}
        {...outline}
      />
      <path
        d={n`M${x - 3} ${base + 6 - len}v${Math.max(len - 30, 4)}`}
        stroke="#fff"
        strokeOpacity={0.55}
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      {len > 30 && (
        <path
          d={n`M${x - 5} ${base + 18 - len / 2}h10`}
          stroke={INK}
          strokeOpacity={0.35}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      )}
    </g>
  )
}

function Star({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) {
  const k = r * 0.3
  return (
    <path
      d={n`M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z`}
      fill={fill}
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinejoin="round"
    />
  )
}

// Motion marks use currentColor so they read on light and dark grounds.
const line = {
  stroke: 'currentColor',
  strokeWidth: 3.5,
  fill: 'none',
  strokeLinecap: 'round' as const,
}

function Effects({ pose }: { pose: ManitoPose }) {
  if (pose === 'saluda')
    return (
      <>
        <path d="M62 76q-14 24 0 48" {...line} />
        <path d="M44 64q-20 36 0 72" {...line} />
        <path d="M238 76q14 24 0 48" {...line} />
        <path d="M256 64q20 36 0 72" {...line} />
      </>
    )
  if (pose === 'senala')
    return (
      <>
        <path d="M236 56l18-12" {...line} />
        <path d="M244 80l22-2" {...line} />
        <path d="M226 34l6-20" {...line} />
      </>
    )
  return (
    <>
      <Star x={58} y={64} r={16} fill="var(--danger)" />
      <Star x={244} y={54} r={13} fill="var(--link)" />
      <Star x={250} y={150} r={10} fill={SUN} />
      <Star x={48} y={160} r={9} fill={SUN} />
      <circle cx={86} cy={34} r={5} fill="var(--danger)" />
      <circle cx={216} cy={96} r={4.5} fill="var(--link)" />
    </>
  )
}

function Mouth({ kind }: { kind: 'smile' | 'grin' | 'open' }) {
  if (kind === 'open')
    return (
      <>
        <path d="M137 160q13 0 26 0q-2 15 -13 15q-11 0 -13 -15z" fill={INK} />
        <path
          d="M143 169q7 5 14 0"
          fill="none"
          stroke="var(--danger)"
          strokeWidth={3}
          strokeLinecap="round"
        />
      </>
    )
  if (kind === 'grin')
    return (
      <>
        <path d="M140 162q10 8 20 0" fill="none" {...outline} strokeLinecap="round" />
        <path
          d="M128 138q7 -5 14 -1"
          fill="none"
          stroke={INK}
          strokeWidth={3}
          strokeLinecap="round"
        />
      </>
    )
  return <path d="M138 163q12 11 24 0" fill="none" {...outline} strokeLinecap="round" />
}

export function Manito({ pose, className }: { pose: ManitoPose; className?: string }) {
  const p = POSES[pose]
  return (
    <svg
      viewBox="0 0 300 260"
      aria-hidden="true"
      focusable="false"
      className={`manito m-${pose} ${className ?? ''}`}
    >
      <ellipse
        className="m-shadow"
        cx={150}
        cy={248}
        rx={58}
        ry={7}
        fill="currentColor"
        opacity={0.14}
      />
      <g className="m-fx">
        <Effects pose={pose} />
      </g>
      <g className="m-gesture">
        <g transform={n`rotate(${p.tilt} 150 200)`}>
          <g className="m-body">
            <Finger x={104} len={p.thumb[0]} angle={p.thumb[1]} width={19} base={150} />
            {p.fingers.map(([len, angle], i) => (
              <Finger key={i} x={118 + 18 * i} len={len} angle={angle} />
            ))}
            <rect x={102} y={104} width={96} height={92} rx={36} fill={SUN} {...outline} />
            <path
              d="M188 128v40q0 16 -16 22"
              fill="none"
              stroke={INK}
              strokeOpacity={0.18}
              strokeWidth={8}
              strokeLinecap="round"
            />
            <path
              d="M114 114q16 -6 34 -4"
              stroke="#fff"
              strokeOpacity={0.6}
              strokeWidth={5}
              strokeLinecap="round"
              fill="none"
            />
            <g className="m-eyes">
              <circle cx={135} cy={146} r={6} fill={INK} />
              <circle cx={165} cy={146} r={6} fill={INK} />
              <circle cx={137} cy={144} r={2} fill="#fff" />
              <circle cx={167} cy={144} r={2} fill="#fff" />
            </g>
            <circle cx={123} cy={161} r={6.5} fill="var(--danger)" opacity={0.5} />
            <circle cx={177} cy={161} r={6.5} fill="var(--danger)" opacity={0.5} />
            <Mouth kind={p.mouth} />
            <rect x={112} y={190} width={76} height={24} rx={10} fill="var(--link)" {...outline} />
            <path
              d="M124 202h52"
              stroke="#fff"
              strokeOpacity={0.5}
              strokeWidth={3}
              strokeDasharray="2 8"
              strokeLinecap="round"
            />
            <rect x={124} y={212} width={52} height={30} rx={6} fill="var(--link)" {...outline} />
          </g>
        </g>
      </g>
    </svg>
  )
}
