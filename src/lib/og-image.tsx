import { ImageResponse } from 'next/og'

import {
  buildDefaultOgCard,
  buildOpportunityOgCard,
  OG_IMAGE_SIZE,
  OG_PALETTE,
  type OpportunityOgInput,
} from './og-card'

export function renderDefaultOgImage(locale: string): ImageResponse {
  const card = buildDefaultOgCard(locale)

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: OG_PALETTE.indigo,
        color: OG_PALETTE.card,
        padding: '56px 64px',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              width: '20px',
              height: '20px',
              borderRadius: '9999px',
              backgroundColor: OG_PALETTE.sun,
              border: `3px solid ${OG_PALETTE.ink}`,
            }}
          />
          <span
            style={{
              fontSize: '32px',
              fontWeight: 700,
              letterSpacing: '-0.02em',
            }}
          >
            {card.brand}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '10px 22px',
            borderRadius: '9999px',
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            border: '2px solid rgba(255, 255, 255, 0.28)',
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {card.eyebrow}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '22px',
          maxWidth: '960px',
        }}
      >
        <div
          style={{
            fontSize: '74px',
            fontWeight: 800,
            lineHeight: 1.06,
            letterSpacing: '-0.03em',
          }}
        >
          {card.headline}
        </div>
        <div
          style={{
            fontSize: '30px',
            lineHeight: 1.35,
            color: 'rgba(255, 255, 255, 0.88)',
          }}
        >
          {card.subtitle}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '14px 28px',
            borderRadius: '9999px',
            backgroundColor: OG_PALETTE.sun,
            color: OG_PALETTE.ink,
            border: `3px solid ${OG_PALETTE.ink}`,
            fontSize: '22px',
            fontWeight: 700,
          }}
        >
          {card.badge}
        </div>
      </div>
    </div>,
    {
      ...OG_IMAGE_SIZE,
    },
  )
}

export function renderOpportunityOgImage(
  locale: string,
  opp: OpportunityOgInput | null,
): ImageResponse {
  if (!opp) return renderDefaultOgImage(locale)

  const card = buildOpportunityOgCard(locale, opp)

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: OG_PALETTE.indigo,
        padding: '44px 52px',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: OG_PALETTE.card,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <div
            style={{
              width: '18px',
              height: '18px',
              borderRadius: '9999px',
              backgroundColor: OG_PALETTE.sun,
              border: `3px solid ${OG_PALETTE.ink}`,
            }}
          />
          <span
            style={{
              fontSize: '28px',
              fontWeight: 700,
              letterSpacing: '-0.02em',
            }}
          >
            {card.brand}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '8px 18px',
              borderRadius: '9999px',
              backgroundColor: 'rgba(255, 255, 255, 0.14)',
              border: '2px solid rgba(255, 255, 255, 0.26)',
              fontSize: '20px',
              fontWeight: 600,
            }}
          >
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '9999px',
                backgroundColor: card.causeColor,
                border: '2px solid #ffffff',
              }}
            />
            <span>{card.causeLabel}</span>
          </div>

          {card.tag ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '8px 18px',
                borderRadius: '9999px',
                backgroundColor: OG_PALETTE.sun,
                color: OG_PALETTE.ink,
                fontSize: '20px',
                fontWeight: 700,
              }}
            >
              {card.tag}
            </div>
          ) : null}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flexGrow: 1,
          marginTop: '28px',
          backgroundColor: OG_PALETTE.card,
          color: OG_PALETTE.ink,
          borderRadius: '28px',
          border: `4px solid ${OG_PALETTE.ink}`,
          boxShadow: `8px 8px 0 ${OG_PALETTE.ink}`,
          padding: '40px 44px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          <div
            style={{
              fontSize: '46px',
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              color: OG_PALETTE.ink,
            }}
          >
            {card.title}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              fontSize: '26px',
              fontWeight: 600,
              color: OG_PALETTE.muted,
            }}
          >
            <span>{card.organization}</span>
            {card.verified ? (
              <span
                style={{
                  padding: '4px 14px',
                  borderRadius: '9999px',
                  backgroundColor: OG_PALETTE.soft,
                  color: OG_PALETTE.indigo,
                  fontSize: '19px',
                  fontWeight: 700,
                }}
              >
                {card.verifiedLabel}
              </span>
            ) : null}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '24px',
            paddingTop: '24px',
            borderTop: `2px solid ${OG_PALETTE.soft}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              maxWidth: '470px',
            }}
          >
            <span
              style={{
                fontSize: '16px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: OG_PALETTE.muted,
              }}
            >
              {card.scheduleLabel}
            </span>
            <span
              style={{
                fontSize: '24px',
                fontWeight: 700,
                color: OG_PALETTE.ink,
              }}
            >
              {card.schedule}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              maxWidth: '470px',
            }}
          >
            <span
              style={{
                fontSize: '16px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: OG_PALETTE.muted,
              }}
            >
              {card.locationLabel} · {card.modalityLabel}
            </span>
            <span
              style={{
                fontSize: '24px',
                fontWeight: 700,
                color: OG_PALETTE.ink,
              }}
            >
              {card.location}
            </span>
          </div>
        </div>
      </div>
    </div>,
    {
      ...OG_IMAGE_SIZE,
    },
  )
}
