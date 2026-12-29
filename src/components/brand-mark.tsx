/**
 * The logo's hand (DESIGN.md › Logo), one digit per square: which of its four colours it takes, from
 * the fingertips to the wrist.
 */
const HAND = `
...11.11......
...12.21.11...
12.21.12.21...
22.22.22.12...
12.21.22.21...
22.22.32.22...
23.22.22.22...
32323332323.32
23232323232.22
33333333323332
33333333332333
4343434343334.
343434343333..
.3444444434...
..44443444....
..44444444....`
  .trim()
  .split('\n')

export const HAND_SIZE = { width: 14, height: 16 }

/** One path per colour. */
export const HAND_PATHS = ['1', '2', '3', '4'].map((color) =>
  HAND.flatMap((row, y) =>
    row
      .split('')
      .map((square, x) => (square === color ? `M${String(x)} ${String(y)}h1v1h-1z` : '')),
  ).join(''),
)

/** Decorative: the name goes beside it. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${String(HAND_SIZE.width)} ${String(HAND_SIZE.height)}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
    >
      {HAND_PATHS.map((d, i) => (
        <path key={i} d={d} fill={`var(--hand-${String(i + 1)})`} />
      ))}
    </svg>
  )
}
