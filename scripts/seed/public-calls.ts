// Real volunteering calls, transcribed by hand from each organizer's own site.
// Sources, dates consulted and what was taken: docs/research/fuentes-datos.md.
// Every call stays a draft until the author approves it (APPROVED_BY_AUTHOR).
import type { SeedOpp, SeedOrg, SeedSession } from './generate'

export type PublicOrg = SeedOrg & { is_sample: false }

export type PublicCall = Omit<SeedOpp, 'min_age'> & {
  /** null when the source does not state it; never a guess. Same for `cost`. */
  min_age: number | null
  cost: string | null
  sourceUrl: string
  status: 'draft' | 'published'
  is_sample: false
  city: string | null
  region: string | null
  country: string | null
  contact: string | null
  languages: string[]
  sessions: Omit<SeedSession, 'id' | 'opportunity_id'>[]
}

/** Ids the author reviewed and approved for publishing. */
export const APPROVED_BY_AUTHOR: string[] = [
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1001', // Banco de Alimentos, approved 2026-12-10
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1002', // Cruz Roja ciclo 1, approved 2026-12-10
]

const BANCO = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0001'
const CRUZ_ROJA = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0002'

export const PUBLIC_ORGS: PublicOrg[] = [
  {
    id: BANCO,
    name: 'Banco de Alimentos de Bogotá',
    // No legal id is published on the source; the field records where the org was verified.
    legal_id: 'fuente: bancodealimentos.org.co',
    website: 'https://www.bancodealimentos.org.co',
    description:
      'Fundación de la Arquidiócesis de Bogotá que recibe y distribuye alimentos a organizaciones sociales desde 2001.',
    city: 'Bogotá',
    region: 'Bogotá D.C.',
    is_sample: false,
  },
  {
    id: CRUZ_ROJA,
    name: 'Cruz Roja Colombiana Seccional Cundinamarca y Bogotá',
    legal_id: 'fuente: cruzrojabogota.org.co',
    website: 'https://www.cruzrojabogota.org.co',
    description: 'Seccional de la Cruz Roja Colombiana para Bogotá y Cundinamarca.',
    city: 'Bogotá',
    region: 'Bogotá D.C.',
    is_sample: false,
  },
]

/** Saturdays from..to (inclusive), 8:00–12:00 Bogotá time. */
function saturdays(from: string, to: string, spots: number): PublicCall['sessions'] {
  const out: PublicCall['sessions'] = []
  for (
    let d = new Date(`${from}T12:00:00Z`);
    d <= new Date(`${to}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 7)
  ) {
    const day = d.toISOString().slice(0, 10)
    out.push({
      starts_at: `${day}T08:00:00-05:00`,
      ends_at: `${day}T12:00:00-05:00`,
      spots_total: spots,
    })
  }
  return out
}

export const PUBLIC_CALLS: PublicCall[] = [
  {
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1001',
    org_id: BANCO,
    title: 'Manos a la Obra: selección y alistamiento de alimentos',
    description:
      'Apoyo directo a la tarea diaria de la planta operativa del Banco de Alimentos: seleccionar, clasificar y alistar alimentos y bienes que luego llegan a organizaciones sociales. Ve con pantalón y zapatos cómodos. Postúlate en la página del Banco de Alimentos para acordar tu turno.',
    cause: 'hunger_poverty',
    is_remote: false,
    address: 'Calle 19A # 32-50',
    lat: 4.62087,
    lng: -74.08973,
    city: 'Bogotá',
    region: 'Bogotá D.C.',
    country: 'CO',
    schedule_type: 'recurring',
    recurrence_text:
      'Lunes a viernes de 8:00 a. m. a 4:00 p. m. y sábados de 8:00 a. m. a 12:00 m. Aquí se listan los sábados.',
    duration_hours: 4,
    min_age: null,
    cost: null,
    skills: [],
    languages: ['es'],
    contact: 'Gestión social: +57 312 501 4578',
    sourceUrl: 'https://www.bancodealimentos.org.co/ayudanos-a-ayudar/voluntariado-corporativo/',
    status: 'published',
    is_sample: false,
    sessions: saturdays('2026-12-19', '2027-02-27', 10),
  },
  {
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1002',
    org_id: CRUZ_ROJA,
    title: 'Voluntariado Cruz Roja: curso de formación, ciclo 1',
    description:
      'Primer ciclo del año para formarse como voluntario o voluntaria de la Cruz Roja en Bogotá y trabajar con comunidades vulnerables. Inscripciones del 10 de diciembre al 10 de enero; el curso de formación empieza entre el 22 y el 30 de enero. El proceso tiene un costo de inscripción y otro del curso, que se pagan a la Cruz Roja. Requisitos: tener más de 14 años, estar estudiando o trabajando y tener disponibilidad.',
    cause: 'emergencies',
    is_remote: false,
    address: 'Carrera 23 # 73-19',
    lat: 4.66385,
    lng: -74.06576,
    city: 'Bogotá',
    region: 'Bogotá D.C.',
    country: 'CO',
    schedule_type: 'one_off',
    recurrence_text:
      'El curso empieza entre el 22 y el 30 de enero; el horario lo confirma la Cruz Roja.',
    duration_hours: 8,
    min_age: 14,
    cost: 'La inscripción y el curso tienen costo; se pagan a la Cruz Roja.',
    skills: ['empatía para trabajar con comunidades'],
    languages: ['es'],
    contact: 'Teléfono (601) 746 09 09, opción 1 · WhatsApp 317 363 8993',
    sourceUrl: 'https://www.cruzrojabogota.org.co/haztevoluntario',
    status: 'published',
    is_sample: false,
    // The source gives the course start window ("22 al 30 de enero") but no hours or spots:
    // an all-day window, shown as dates only; spots are hidden for public calls.
    sessions: [
      {
        starts_at: '2027-01-22T00:00:00-05:00',
        ends_at: '2027-01-30T23:59:00-05:00',
        spots_total: 1,
      },
    ],
  },
]
