import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { ImageResponse } from 'next/og'
import type { ReactElement } from 'react'

import {
  buildDefaultOgCard,
  buildOpportunityOgCard,
  OG_IMAGE_SIZE,
  OG_PALETTE,
  type OpportunityOgInput,
} from './og-card'

import { HAND_PATHS } from '@/components/brand-mark'
import { CauseHand } from '@/components/cause-hand'

const { ground, text, soft, sun, ink, hand } = OG_PALETTE

// Written out whole, so the build finds the files and ships them.
const fontFiles = Promise.all([
  readFile(join(process.cwd(), 'assets/Gabarito-Black.ttf')),
  readFile(join(process.cwd(), 'assets/AtkinsonHyperlegible-Bold.ttf')),
]).catch(() => null) // without them the image uses the default font

/** The ribbon and two of the 3D hands, drawn by scripts/ribbon-stills.ts. */
const background = readFile(join(process.cwd(), 'assets/share-background.png'), 'base64').catch(
  () => null, // without it the text stays on the plain colour
)

async function draw(children: ReactElement): Promise<ImageResponse> {
  const files = await fontFiles
  return new ImageResponse(children, {
    ...OG_IMAGE_SIZE,
    ...(files && {
      fonts: [
        { name: 'Gabarito', data: files[0], weight: 900 },
        { name: 'Atkinson', data: files[1], weight: 700 },
      ],
    }),
  })
}

const canvas = {
  position: 'relative',
  width: '100%',
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  backgroundColor: ground,
  color: text,
  fontFamily: 'Atkinson',
  fontSize: 28,
} as const
const title = { fontFamily: 'Gabarito', fontWeight: 900, letterSpacing: '-0.03em' } as const

function Label({ bg, color = text, children }: { bg: string; color?: string; children: string }) {
  return (
    <div
      style={{
        display: 'flex',
        padding: '8px 18px',
        borderRadius: 12,
        backgroundColor: bg,
        color,
        fontSize: 24,
      }}
    >
      {children}
    </div>
  )
}

/** The hand at 3px per square. */
function Brand({ name }: { name: string }) {
  return (
    <div style={{ ...title, display: 'flex', alignItems: 'center', gap: 14, fontSize: 42 }}>
      <svg viewBox="0 0 14 16" width={42} height={48}>
        {HAND_PATHS.map((d, i) => (
          <path key={d} d={d} fill={hand[i]} />
        ))}
      </svg>
      {name}
    </div>
  )
}

export async function renderDefaultOgImage(locale: string): Promise<ImageResponse> {
  const card = buildDefaultOgCard(locale)
  const image = await background
  return draw(
    <div style={canvas}>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a PNG, not a page.
        <img
          src={`data:image/png;base64,${image}`}
          width={1200}
          height={630}
          style={{ position: 'absolute', left: 0, top: 0 }}
        />
      )}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '44px 64px 0',
        }}
      >
        <Brand name={card.brand} />
        <Label bg={soft}>{card.badge}</Label>
      </div>
      <div
        style={{
          ...title,
          display: 'flex',
          marginTop: 26,
          marginLeft: 60,
          width: 740,
          fontSize: 100,
          lineHeight: 0.95,
        }}
      >
        {card.headline}
      </div>
      <div style={{ display: 'flex', marginTop: 20, marginLeft: 64 }}>{card.subtitle}</div>
    </div>,
  )
}

export function renderOpportunityOgImage(
  locale: string,
  opp: OpportunityOgInput | null,
): Promise<ImageResponse> {
  if (!opp) return renderDefaultOgImage(locale)

  const card = buildOpportunityOgCard(locale, opp)
  const long = card.title.length > 60
  const fact = (label: string, value: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', width: 370, gap: 2 }}>
      <span style={{ fontSize: 20 }}>{label}</span>
      <span style={{ fontSize: 24, lineHeight: 1.2 }}>{value}</span>
    </div>
  )
  return draw(
    <div style={canvas}>
      <div
        style={{
          position: 'absolute',
          right: 40,
          top: 60,
          width: 290,
          height: 570,
          display: 'flex',
          overflow: 'hidden',
        }}
      >
        <CauseHand cause={card.cause} width={290} />
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: 880,
          height: '100%',
          padding: '40px 0 44px 56px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <Brand name={card.brand} />
          <div style={{ display: 'flex', gap: 10, marginTop: 34 }}>
            <Label bg={soft}>{card.causeLabel}</Label>
            {card.tag && (
              <Label bg={card.tag.kind === 'public_call' ? text : sun} color={ink}>
                {card.tag.label}
              </Label>
            )}
          </div>
          <div
            style={{
              ...title,
              display: 'flex',
              marginTop: 20,
              // The longest title, organization, schedule and address fit together.
              fontSize: long ? 50 : 72,
              lineHeight: 1,
            }}
          >
            {card.title}
          </div>
          <div style={{ display: 'flex', marginTop: 16, fontSize: long ? 24 : 28 }}>
            {card.organization + (card.orgBadge ? ` · ${card.orgBadge}` : '')}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 40 }}>
          {fact(card.scheduleLabel, card.schedule)}
          {fact(`${card.locationLabel} · ${card.modalityLabel}`, card.location)}
        </div>
      </div>
    </div>,
  )
}
