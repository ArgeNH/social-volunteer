import type { ReactNode } from 'react'

import { CAUSES, type Cause } from '@/lib/causes'

/** Skin, its shaded tone and the sleeve of each cause's arm; the 3D hands use the same ones. */
export const HANDS: Record<Cause, { skin: string; shade: string; sleeve: string }> = {
  environment: { skin: '#8a5230', shade: '#6f3f22', sleeve: '#1d6b35' },
  animals: { skin: '#f3c095', shade: '#d99d6c', sleeve: '#5b2bb5' },
  education: { skin: '#5c3421', shade: '#452415', sleeve: '#1673c9' },
  health: { skin: '#d99a68', shade: '#b97a4a', sleeve: '#ffffff' },
  hunger_poverty: { skin: '#f7cfa9', shade: '#dfaa7d', sleeve: '#e0245e' },
  equality_inclusion: { skin: '#6f4128', shade: '#55301b', sleeve: '#ffc21a' },
  children_elderly: { skin: '#c58351', shade: '#a4683a', sleeve: '#d52b1e' },
  emergencies: { skin: '#efb688', shade: '#d29263', sleeve: '#2a0a22' },
}

// Dark parts, lighter than plum so they still show on a dark card.
const DARK = '#7a5570'

/** What each hand holds: a plant, a macaw, a pencil, a first aid kit, a carrot, an equals sign, a pinwheel, a torch. */
const OBJECTS: Record<Cause, ReactNode> = {
  environment: (
    <>
      <path d="M75 130V40" stroke="#1d6b35" strokeWidth="9" />
      <path d="M75 78Q20 78 14 26q58 0 61 52z" fill="#2f9a4c" />
      <path d="M75 60Q80 4 136 4q0 56-61 56z" fill="#1d6b35" />
    </>
  ),
  animals: (
    <>
      <path d="M58 92l-8 50h14l6-50zM80 92l-2 56h14l2-56z" fill="#1673c9" />
      <ellipse cx="75" cy="70" rx="25" ry="36" fill="#d8321c" />
      <path d="M52 54q-10 30 8 48 6-26-8-48zM98 54q10 30-8 48-6-26 8-48z" fill="#1673c9" />
      <circle cx="75" cy="28" r="22" fill="#d8321c" />
      <circle cx="65" cy="26" r="9" fill="#fff" />
      <circle cx="85" cy="26" r="9" fill="#fff" />
      <circle cx="66" cy="26" r="4" fill="#22101c" />
      <circle cx="84" cy="26" r="4" fill="#22101c" />
      <path d="M67 32h16l-8 18z" fill="#22101c" />
    </>
  ),
  education: (
    <>
      <path d="M62 150V44L75 10l13 34v106z" fill="#ffc21a" />
      <path d="M62 44L75 10l13 34z" fill="#f7dfb8" />
      <path d="M70 23l5-13 5 13z" fill="#2a0a22" />
      <path d="M75 44v90" stroke="#d99b00" strokeWidth="5" />
    </>
  ),
  health: (
    <>
      <path d="M46 84q0 40 29 40t29-40" fill="none" stroke={DARK} strokeWidth="11" />
      <rect x="20" y="12" width="110" height="76" rx="14" fill="#e0245e" />
      <path d="M67 28h16v14h14v16H83v14H67V58H53V42h14z" fill="#fff" />
    </>
  ),
  hunger_poverty: (
    <>
      <path d="M52 60q23-22 46 0L80 160H70z" fill="#f0761c" />
      <path
        d="M75 54Q60 26 40 14M75 54V4M75 54q12-28 34-38"
        stroke="#1d6b35"
        strokeWidth="10"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M58 78h22M66 94h24" stroke="#b9500a" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  equality_inclusion: (
    <>
      <path d="M70 80h10v80H70z" fill="#f7dfb8" />
      <circle cx="75" cy="46" r="44" fill="#5b2bb5" stroke="#ffc21a" strokeWidth="6" />
      <path d="M54 36h42M54 56h42" stroke="#fff" strokeWidth="11" strokeLinecap="round" />
    </>
  ),
  children_elderly: (
    <>
      <path d="M75 60v90" stroke={DARK} strokeWidth="7" />
      <path d="M75 60L30 15h45zM75 60l45-45v45zM75 60l45 45H75zM75 60L30 105V60z" fill="#1673c9" />
      <path d="M75 60V15l45 0zM75 60H30V15z" fill="#7cc4f5" />
      <circle cx="75" cy="60" r="8" fill="#ffc21a" />
    </>
  ),
  emergencies: (
    <>
      <path d="M60 150V62h30v88z" fill={DARK} />
      <path d="M44 28h62l-14 36H58z" fill="#d52b1e" />
      <path d="M44 28L22 0h106l-22 28z" fill="#fff3a8" />
    </>
  ),
}

// Fingers, top to bottom: y and width.
const FINGERS = [
  [104, 66],
  [124, 70],
  [144, 68],
  [164, 60],
] as const

/**
 * The hand of a cause holding its object (DESIGN.md › Manos). Decorative: name the cause in HTML
 * beside it. Plain attributes only, no classes or tokens, so it can also be drawn in an image.
 */
export function CauseHand({
  cause,
  icon = false,
  width,
  className,
}: {
  cause: Cause
  /** Cropped to the fist and its object, to read at the size of a label. */
  icon?: boolean
  /** Only for images, which have no classes. */
  width?: number
  className?: string
}) {
  const { skin, shade, sleeve } = HANDS[cause]
  // Every other arm is a left one.
  const side = CAUSES.indexOf(cause) % 2 ? { transform: 'matrix(-1 0 0 1 150 0)' } : {}
  const finger = { height: 21, rx: 10.5, fill: skin, stroke: shade, strokeWidth: 2.5 }
  return (
    <svg
      viewBox={icon ? '0 -6 150 196' : '0 -4 150 384'}
      aria-hidden="true"
      className={className}
      {...(width && { width, height: width * 2.56 })}
    >
      <g {...side}>
        <rect x="52" y="160" width="48" height="230" fill={skin} />
        <path d="M52 184q24 12 48 0v14q-24 10-48 0z" fill={shade} />
        <rect x="36" y="100" width="80" height="88" rx="28" fill={shade} />
      </g>
      {OBJECTS[cause]}
      <g {...side}>
        {FINGERS.map(([y, width]) => (
          <rect key={y} x="32" y={y} width={width} {...finger} />
        ))}
        <rect
          {...finger}
          x="84"
          y="96"
          width="24"
          height="62"
          rx="12"
          transform="rotate(24 96 130)"
        />
        <path d="M40 250h72v140H40z" fill={sleeve} />
        <rect x="34" y="240" width="84" height="26" rx="9" fill={sleeve} />
        <path d="M34 262h84" stroke="#2a0a22" strokeOpacity=".28" strokeWidth="4" />
      </g>
    </svg>
  )
}
