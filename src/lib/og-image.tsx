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

import { CauseHand } from '@/components/cause-hand'
import { CAUSES } from '@/lib/causes'

const { pink, rose, plum, yellow, white } = OG_PALETTE

// Written out whole, so the build finds the files and ships them.
const fontFiles = Promise.all([
  readFile(join(process.cwd(), 'assets/Gabarito-Black.ttf')),
  readFile(join(process.cwd(), 'assets/AtkinsonHyperlegible-Bold.ttf')),
]).catch(() => null) // without them the image uses the default font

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
  backgroundColor: pink,
  color: plum,
  fontFamily: 'Atkinson',
  fontSize: 28,
} as const
const title = { fontFamily: 'Gabarito', fontWeight: 900, letterSpacing: '-0.03em' } as const

function Label({ bg, color = plum, children }: { bg: string; color?: string; children: string }) {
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

export function renderDefaultOgImage(locale: string): Promise<ImageResponse> {
  const card = buildDefaultOgCard(locale)
  return draw(
    <div style={canvas}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '40px 56px 0',
        }}
      >
        <div style={{ ...title, display: 'flex', fontSize: 44 }}>{card.brand}</div>
        <Label bg={plum} color={white}>
          {card.badge}
        </Label>
      </div>
      <div
        style={{
          ...title,
          display: 'flex',
          justifyContent: 'center',
          marginTop: 28,
          fontSize: 96,
          lineHeight: 1,
        }}
      >
        {card.headline}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
        {card.subtitle}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: 1200,
          height: 28,
          display: 'flex',
          backgroundColor: rose,
        }}
      />
      {CAUSES.map((cause, i) => (
        <div
          key={cause}
          style={{
            position: 'absolute',
            left: 5 + i * 150,
            // Uneven, as on the home.
            top: 310 + (i % 3) * 22,
            width: 140,
            height: 292 - (i % 3) * 22,
            display: 'flex',
            overflow: 'hidden',
          }}
        >
          <CauseHand cause={cause} width={140} />
        </div>
      ))}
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
          <div style={{ ...title, display: 'flex', fontSize: 40 }}>{card.brand}</div>
          <div style={{ display: 'flex', gap: 10, marginTop: 34 }}>
            <Label bg={white}>{card.causeLabel}</Label>
            {card.tag && (
              <Label
                bg={card.tag.kind === 'public_call' ? plum : yellow}
                color={card.tag.kind === 'public_call' ? white : plum}
              >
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
