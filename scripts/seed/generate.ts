import { BOGOTA_PLACES } from './bogota-places'

import { CAUSES, type Cause } from '@/lib/causes'

export interface SeedOrg {
  id: string
  name: string
  legal_id: string
  website: string | null
  description: string
  city: string
  region: string
}

export interface SeedOpp {
  id: string
  org_id: string
  title: string
  description: string
  cause: Cause
  is_remote: boolean
  address: string | null
  lat: number | null
  lng: number | null
  schedule_type: 'one_off' | 'recurring'
  recurrence_text: string | null
  duration_hours: number
  min_age: number
  skills: string[]
}

export interface SeedSession {
  id: string
  opportunity_id: string
  starts_at: string
  ends_at: string
  spots_total: number
}

export interface SeedData {
  orgs: SeedOrg[]
  opportunities: SeedOpp[]
  sessions: SeedSession[]
}

// Clearly fictitious names: none matches a real NGO.
const ORGS: readonly [string, Cause, string][] = [
  [
    'Colectivo Raíz Andina (ejemplo)',
    'environment',
    'Restauramos cerros y humedales con vecinos de cada localidad.',
  ],
  [
    'Huellitas del Sur (ejemplo)',
    'animals',
    'Hogar de paso y adopción responsable de perros y gatos.',
  ],
  ['Letras al Barrio (ejemplo)', 'education', 'Tutorías y clubes de lectura para niñas y niños.'],
  [
    'Pulso Comunitario (ejemplo)',
    'health',
    'Jornadas de salud preventiva y acompañamiento a pacientes.',
  ],
  [
    'Olla Abierta (ejemplo)',
    'hunger_poverty',
    'Comedores comunitarios y bancos de alimentos de barrio.',
  ],
  [
    'Puentes Diversos (ejemplo)',
    'equality_inclusion',
    'Inclusión de personas migrantes y con discapacidad.',
  ],
  [
    'Abrazo de Generaciones (ejemplo)',
    'children_elderly',
    'Acompañamos a personas mayores y a la primera infancia.',
  ],
  [
    'Red Ladera Segura (ejemplo)',
    'emergencies',
    'Brigadas vecinales de gestión del riesgo y primeros auxilios.',
  ],
  [
    'Semilla Urbana (ejemplo)',
    'environment',
    'Huertas urbanas y compostaje en parques y colegios.',
  ],
  [
    'Patas y Corazón (ejemplo)',
    'animals',
    'Jornadas de esterilización y cuidado de animales callejeros.',
  ],
  ['Aula Viva (ejemplo)', 'education', 'Refuerzo escolar y alfabetización digital para adultos.'],
  [
    'Manos al Plato (ejemplo)',
    'hunger_poverty',
    'Recuperamos alimentos de plazas de mercado para familias.',
  ],
]

const TEMPLATES: Record<Cause, readonly [string, string, string[]][]> = {
  environment: [
    [
      'Siembra de árboles nativos',
      'Plantamos especies nativas y retiramos retamo espinoso. Llevamos herramientas e hidratación.',
      ['trabajo al aire libre'],
    ],
    [
      'Limpieza de humedal',
      'Recogemos residuos y clasificamos el material reciclable junto a guías ambientales.',
      ['trabajo al aire libre'],
    ],
    [
      'Huerta comunitaria',
      'Preparamos camas de cultivo, compost y riego en una huerta de barrio.',
      ['jardinería'],
    ],
    [
      'Mapeo de arbolado urbano',
      'Registramos árboles del barrio en una app para el inventario ciudadano.',
      ['uso de celular'],
    ],
  ],
  animals: [
    [
      'Paseo de perros del refugio',
      'Sacamos a pasear y socializamos a perros que esperan adopción.',
      ['amor por los animales'],
    ],
    [
      'Jornada de adopción',
      'Apoyamos la feria de adopción: registro, orientación y cuidado de los animales.',
      ['atención al público'],
    ],
    [
      'Limpieza del hogar de paso',
      'Aseo de caniles, lavado de cobijas y preparación de comida.',
      [],
    ],
    [
      'Fotografía para adopciones',
      'Tomamos fotos y escribimos perfiles de los animales para redes.',
      ['fotografía', 'redacción'],
    ],
  ],
  education: [
    [
      'Tutorías de matemáticas',
      'Acompañamos tareas de matemáticas de estudiantes de primaria.',
      ['matemáticas', 'paciencia'],
    ],
    [
      'Club de lectura infantil',
      'Leemos en voz alta y proponemos juegos alrededor de cada cuento.',
      ['lectura en voz alta'],
    ],
    [
      'Alfabetización digital',
      'Enseñamos a personas adultas a usar correo, videollamadas y trámites en línea.',
      ['computación básica'],
    ],
    [
      'Conversación en inglés',
      'Practicamos inglés conversacional con jóvenes de colegios públicos.',
      ['inglés intermedio'],
    ],
  ],
  health: [
    [
      'Jornada de toma de tensión',
      'Apoyamos la logística de una jornada de prevención con personal de salud.',
      ['logística'],
    ],
    [
      'Acompañamiento hospitalario',
      'Leemos y conversamos con pacientes que reciben pocas visitas.',
      ['escucha activa'],
    ],
    [
      'Campaña de donación de sangre',
      'Orientamos a donantes y organizamos turnos y refrigerios.',
      ['atención al público'],
    ],
    [
      'Talleres de salud mental',
      'Apoyamos talleres de autocuidado guiados por psicólogas.',
      ['escucha activa'],
    ],
  ],
  hunger_poverty: [
    [
      'Comedor comunitario',
      'Preparamos y servimos almuerzos para familias del sector.',
      ['cocina'],
    ],
    ['Banco de alimentos', 'Clasificamos y empacamos mercados para entregar a familias.', []],
    [
      'Recuperación en plaza de mercado',
      'Recogemos frutas y verduras aptas que no se vendieron.',
      ['trabajo físico'],
    ],
    ['Ropero solidario', 'Organizamos donaciones de ropa por tallas y temporadas.', []],
  ],
  equality_inclusion: [
    [
      'Acompañamiento a familias migrantes',
      'Orientamos sobre trámites, salud y educación a familias recién llegadas.',
      ['escucha activa'],
    ],
    [
      'Lengua de señas básica',
      'Apoyamos un taller de lengua de señas para vecinos y comerciantes.',
      ['lengua de señas'],
    ],
    [
      'Deporte inclusivo',
      'Acompañamos entrenamientos de deporte adaptado en un parque.',
      ['deporte'],
    ],
    [
      'Mentorías de empleo',
      'Revisamos hojas de vida y simulamos entrevistas de trabajo.',
      ['recursos humanos'],
    ],
  ],
  children_elderly: [
    [
      'Tarde con personas mayores',
      'Juegos de mesa, música y conversación en un hogar geriátrico.',
      ['paciencia'],
    ],
    [
      'Vacaciones recreativas',
      'Actividades lúdicas y deportivas para niñas y niños del barrio.',
      ['recreación'],
    ],
    [
      'Llamadas de compañía',
      'Llamamos cada semana a personas mayores que viven solas.',
      ['escucha activa'],
    ],
    [
      'Taller de memoria',
      'Acompañamos ejercicios de memoria y manualidades con adultos mayores.',
      [],
    ],
  ],
  emergencies: [
    [
      'Brigada de gestión del riesgo',
      'Formación en evacuación y primeros auxilios para líderes de ladera.',
      ['primeros auxilios'],
    ],
    [
      'Centro de acopio',
      'Recibimos, clasificamos y despachamos donaciones para emergencias.',
      ['logística'],
    ],
    [
      'Simulacro de evacuación',
      'Apoyamos la señalización y el conteo en un simulacro barrial.',
      [],
    ],
    [
      'Mapa de riesgos comunitario',
      'Caminamos el barrio identificando puntos de riesgo con la comunidad.',
      ['uso de celular'],
    ],
  ],
}

const DAY = 24 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000
const BOGOTA_UTC_OFFSET_H = 5
const OPPORTUNITIES = 48
const WEEKS = 8

function item<T>(xs: readonly T[], i: number): T {
  const v = xs[i]
  if (v === undefined) throw new RangeError(`index ${String(i)} out of ${String(xs.length)}`)
  return v
}

function prng(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  const next = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(xs: readonly T[]): T => item(xs, Math.floor(next() * xs.length)),
    uuid: () => {
      const h = Array.from({ length: 32 }, () => Math.floor(next() * 16).toString(16)).join('')
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20)}`
    },
  }
}

/** Deterministic fictitious Bogotá data: same `seed` and `now` give the same output. */
export function generateSeed(opts: { seed: number; now: Date }): SeedData {
  const r = prng(opts.seed)
  const midnightUtc = Date.UTC(
    opts.now.getUTCFullYear(),
    opts.now.getUTCMonth(),
    opts.now.getUTCDate(),
  )
  const at = (dayOffset: number, localHour: number) =>
    midnightUtc + dayOffset * DAY + (localHour + BOGOTA_UTC_OFFSET_H) * HOUR

  const orgs: SeedOrg[] = ORGS.map(([name, , description]) => ({
    id: r.uuid(),
    name,
    legal_id: `9${String(r.int(10000000, 99999999))}-${String(r.int(0, 9))}`,
    website: null,
    description,
    city: 'Bogotá',
    region: 'Bogotá D.C.',
  }))

  const opportunities: SeedOpp[] = []
  const sessions: SeedSession[] = []
  for (let i = 0; i < OPPORTUNITIES; i++) {
    const cause = item(CAUSES, i % CAUSES.length)
    const causeOrgs = orgs.filter((_, k) => item(ORGS, k)[1] === cause)
    const org = causeOrgs.length ? r.pick(causeOrgs) : r.pick(orgs)
    const [baseTitle, description, skills] = r.pick(TEMPLATES[cause])
    const isRemote = i % 5 === 0
    const place = r.pick(BOGOTA_PLACES)
    const recurring = r.next() < 0.5
    const duration = r.int(2, 5)
    const hour = r.int(7, 15)
    const id = r.uuid()
    opportunities.push({
      id,
      org_id: org.id,
      title: isRemote ? `${baseTitle} (virtual)` : `${baseTitle} — ${place.locality}`,
      description,
      cause,
      is_remote: isRemote,
      address: isRemote ? null : `${place.spot}, ${place.locality}`,
      // Small jitter so pins on one spot don't overlap; stays well inside the city bbox.
      lat: isRemote ? null : Math.round((place.lat + (r.next() - 0.5) * 0.004) * 1e6) / 1e6,
      lng: isRemote ? null : Math.round((place.lng + (r.next() - 0.5) * 0.004) * 1e6) / 1e6,
      schedule_type: recurring ? 'recurring' : 'one_off',
      recurrence_text: recurring ? 'Cada semana, mismo día y hora' : null,
      duration_hours: duration,
      min_age: r.pick([14, 16, 18, 18]),
      skills: [...skills],
    })
    const firstDay = r.int(1, 7)
    const count = recurring ? WEEKS : 1
    const startDay = recurring ? firstDay : r.int(3, 40)
    const spots = r.int(5, 30)
    for (let w = 0; w < count; w++) {
      const start = at(startDay + w * 7, hour)
      sessions.push({
        id: r.uuid(),
        opportunity_id: id,
        starts_at: new Date(start).toISOString(),
        ends_at: new Date(start + duration * HOUR).toISOString(),
        spots_total: spots,
      })
    }
  }
  return { orgs, opportunities, sessions }
}
