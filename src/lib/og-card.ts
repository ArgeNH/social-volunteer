import type { Locale } from '@/i18n/routing'
import { BRAND } from '@/lib/brand'
import { CAUSE_COLORS, type Cause } from '@/lib/causes'
import { isAllDay } from '@/lib/dates'
import { resolveLocale } from '@/lib/seo'

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
} as const

export const OG_CONTENT_TYPE = 'image/png'

export const OG_PALETTE = {
  indigo: '#1e2a78',
  sun: '#ffd21f',
  ink: '#141833',
  card: '#ffffff',
  paper: '#f7f7fb',
  muted: '#4b5079',
  soft: '#e9ebf7',
  danger: '#d52b1e',
} as const

const TIME_ZONE = 'America/Bogota'
const INTL_LOCALE: Record<Locale, string> = {
  es: 'es-CO',
  en: 'en-US',
}

export interface DefaultOgCard {
  brand: string
  eyebrow: string
  headline: string
  subtitle: string
  badge: string
  alt: string
}

export interface OpportunityOgSession {
  starts_at: string
  ends_at: string
}

export interface OpportunityOgInput {
  title: string
  cause: Cause
  is_remote: boolean
  address: string | null
  city: string | null
  recurrence_text: string | null
  is_sample: boolean
  source_url: string | null
  organization: {
    name: string
    status: string
  }
  sessions: readonly OpportunityOgSession[]
}

export interface OpportunityOgCard {
  brand: string
  title: string
  organization: string
  verified: boolean
  verifiedLabel: string
  causeLabel: string
  causeColor: string
  tag: string | null
  scheduleLabel: string
  schedule: string
  modalityLabel: string
  locationLabel: string
  location: string
  cta: string
  alt: string
}

const DEFAULT_COPY: Record<Locale, Omit<DefaultOgCard, 'brand'>> = {
  es: {
    eyebrow: 'Voluntariado cerca de ti',
    headline: 'Echa una mano cerca de ti.',
    subtitle: 'Voluntariados verificados con fecha, lugar y quién organiza.',
    badge: 'Gratis · Sin cuenta para buscar',
    alt: `${BRAND} — Voluntariado cerca de ti`,
  },
  en: {
    eyebrow: 'Volunteering near you',
    headline: 'Lend a hand near you.',
    subtitle: 'Verified volunteering with date, place and who organizes it.',
    badge: 'Free · No account needed to search',
    alt: `${BRAND} — Volunteering near you`,
  },
}

const CAUSE_LABELS: Record<Locale, Record<Cause, string>> = {
  es: {
    environment: 'Ambiente',
    animals: 'Animales',
    education: 'Educación',
    health: 'Salud',
    hunger_poverty: 'Hambre y pobreza',
    equality_inclusion: 'Igualdad e inclusión',
    children_elderly: 'Niñez y personas mayores',
    emergencies: 'Emergencias',
  },
  en: {
    environment: 'Environment',
    animals: 'Animals',
    education: 'Education',
    health: 'Health',
    hunger_poverty: 'Hunger and poverty',
    equality_inclusion: 'Equality and inclusion',
    children_elderly: 'Children and older people',
    emergencies: 'Emergencies',
  },
}

const OPPORTUNITY_COPY: Record<
  Locale,
  {
    verified: string
    sample: string
    publicCall: string
    remote: string
    onsite: string
    scheduleLabel: string
    locationLabel: string
    checkDates: string
    cta: string
  }
> = {
  es: {
    verified: 'Verificada',
    sample: 'Ejemplo',
    publicCall: 'Convocatoria pública',
    remote: 'Remoto',
    onsite: 'Presencial',
    scheduleLabel: 'Cuándo',
    locationLabel: 'Dónde',
    checkDates: 'Consultar fechas',
    cta: `Ver detalles en ${BRAND}`,
  },
  en: {
    verified: 'Verified',
    sample: 'Sample',
    publicCall: 'Public call',
    remote: 'Remote',
    onsite: 'In person',
    scheduleLabel: 'When',
    locationLabel: 'Where',
    checkDates: 'Check dates',
    cta: `View details on ${BRAND}`,
  },
}

function truncateText(text: string, maxLength: number): string {
  const normalized = text.trim().replace(/\s+/g, ' ')
  if (normalized.length <= maxLength) return normalized
  const slice = normalized.slice(0, maxLength - 1)
  const lastSpace = slice.lastIndexOf(' ')
  const cut = lastSpace >= Math.floor(maxLength * 0.6) ? slice.slice(0, lastSpace) : slice
  return `${cut.trimEnd()}…`
}

function formatSessionDate(locale: Locale, session: OpportunityOgSession): string {
  const start = new Date(session.starts_at)
  const allDay = isAllDay(session.starts_at, session.ends_at)
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    dateStyle: 'medium',
    ...(allDay ? {} : { timeStyle: 'short' }),
    timeZone: TIME_ZONE,
  }).format(start)
}

function resolveSchedule(locale: Locale, opp: OpportunityOgInput): string {
  if (opp.sessions.length > 0) {
    const earliest = [...opp.sessions].sort(
      (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
    )[0]
    if (earliest) return formatSessionDate(locale, earliest)
  }
  const recurrence = opp.recurrence_text?.trim()
  if (recurrence) return truncateText(recurrence, 72)
  return OPPORTUNITY_COPY[locale].checkDates
}

function resolveLocation(locale: Locale, opp: OpportunityOgInput): string {
  const copy = OPPORTUNITY_COPY[locale]
  if (opp.is_remote) return copy.remote
  const place = [opp.address, opp.city]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ')
  return place ? truncateText(place, 64) : copy.onsite
}

export function buildDefaultOgCard(locale: string): DefaultOgCard {
  const resolved = resolveLocale(locale)
  return {
    brand: BRAND,
    ...DEFAULT_COPY[resolved],
  }
}

export function buildOpportunityOgCard(locale: string, opp: OpportunityOgInput): OpportunityOgCard {
  const resolved = resolveLocale(locale)
  const copy = OPPORTUNITY_COPY[resolved]
  const title = truncateText(opp.title, 96)
  const organization = truncateText(opp.organization.name, 64)
  const tag = opp.is_sample ? copy.sample : opp.source_url ? copy.publicCall : null

  return {
    brand: BRAND,
    title,
    organization,
    verified: opp.organization.status === 'verified',
    verifiedLabel: copy.verified,
    causeLabel: CAUSE_LABELS[resolved][opp.cause],
    causeColor: CAUSE_COLORS[opp.cause],
    tag,
    scheduleLabel: copy.scheduleLabel,
    schedule: resolveSchedule(resolved, opp),
    modalityLabel: opp.is_remote ? copy.remote : copy.onsite,
    locationLabel: copy.locationLabel,
    location: resolveLocation(resolved, opp),
    cta: copy.cta,
    alt: `${title} — ${organization} · ${BRAND}`,
  }
}
