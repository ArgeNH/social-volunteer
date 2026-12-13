import { MAP } from './landing-data'

// A grid of side streets every 44px, skewed a little so it reads as a city and not as graph paper.
const STREETS_X = Array.from({ length: Math.ceil(MAP.width / 44) + 2 }, (_, i) => i * 44 - 22)
const STREETS_Y = Array.from({ length: Math.ceil(MAP.height / 44) + 2 }, (_, i) => i * 44 - 22)

/**
 * An illustrated city for the home's map panel, in the panel's own size (MAP). It stands in for a
 * static map image, which Amazon Location bills on every page view. Decorative: the pins carry
 * the meaning and /buscar has the real map.
 */
export function CityBackdrop() {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${String(MAP.width)} ${String(MAP.height)}`}
      className="absolute inset-0 size-full"
    >
      <rect width={MAP.width} height={MAP.height} fill="#eef0f6" />

      <g stroke="#ffffff" strokeWidth="3" transform="rotate(-8 440 270)">
        {STREETS_X.map((x) => (
          <line key={`x${String(x)}`} x1={x} y1={-120} x2={x} y2={MAP.height + 120} />
        ))}
        {STREETS_Y.map((y) => (
          <line key={`y${String(y)}`} x1={-120} y1={y} x2={MAP.width + 120} y2={y} />
        ))}
      </g>

      {/* Parks */}
      <g fill="#d9ecd9">
        <rect x="120" y="70" width="110" height="80" rx="10" />
        <rect x="610" y="330" width="140" height="96" rx="12" />
        <rect x="470" y="60" width="70" height="60" rx="8" />
        <circle cx="250" cy="420" r="46" />
      </g>

      {/* River */}
      <path
        d="M-20 150 C 150 190, 220 120, 360 170 S 560 260, 700 230 S 860 180, 900 210"
        fill="none"
        stroke="#cfe0f5"
        strokeWidth="16"
        strokeLinecap="round"
      />

      {/* Main avenues */}
      <g fill="none" stroke="#ffffff" strokeWidth="9" strokeLinecap="round">
        <path d="M-20 300 L 900 250" />
        <path d="M330 -20 L 470 560" />
        <path d="M-20 520 C 200 440, 520 470, 900 380" />
      </g>
      <g fill="none" stroke="#e2e4f0" strokeWidth="1.5">
        <path d="M-20 300 L 900 250" />
        <path d="M330 -20 L 470 560" />
      </g>
    </svg>
  )
}
