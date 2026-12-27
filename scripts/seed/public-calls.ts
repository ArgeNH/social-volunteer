// Real volunteering calls, transcribed by hand from each organizer's own site.
// Sources, dates consulted and what was taken: docs/research/fuentes-datos.md.
// Every call stays a draft until the author approves it (APPROVED_BY_AUTHOR).
import type { SeedOpp, SeedOrg, SeedSession } from './generate'

export type PublicOrg = SeedOrg & { is_sample: false }

export type PublicCall = Omit<SeedOpp, 'min_age' | 'duration_hours'> & {
  /** null when the source does not state it, never a guess; the same for the next two. */
  min_age: number | null
  duration_hours: number | null
  cost: string | null
  /** Day the source was last opened and compared, YYYY-MM-DD. */
  reviewed_on: string
  /** Day the source says it last changed; null when it does not say. */
  source_modified_on: string | null
  sourceUrl: string
  is_sample: false
  city: string | null
  region: string | null
  country: string | null
  contact: string | null
  languages: string[]
  sessions: Omit<SeedSession, 'id' | 'opportunity_id'>[]
}

/** Ids the author reviewed and approved. The seed loads every other call as a draft. */
export const APPROVED_BY_AUTHOR: string[] = [
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1001', // Banco de Alimentos, approved 2026-12-10
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1002', // Cruz Roja ciclo 1, approved 2026-12-10
  // Approved 2026-12-20:
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1003', // Patrulla Aérea
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1004', // Banco de Alimentos de Cali
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1005', // Calidris
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1006', // Cruz Roja Atlántico
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1007', // Cruz Roja Bolívar
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1008', // Cruz Roja La Guajira
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1009', // Granitos de Paz
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1010', // Pies Descalzos, Barranquilla
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1011', // Pies Descalzos, Cartagena
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1012', // Pies Descalzos, Chocó
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1013', // Pies Descalzos, La Guajira
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1014', // Pies Descalzos, Norte de Santander
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1015', // TECHO
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1016', // Fundación Natura
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1017', // Operación Sonrisa
  '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1018', // ABACO
]

const BANCO = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0001'
const CRUZ_ROJA = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0002'
const PATRULLA = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0003'
const BANCO_CALI = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0004'
const CALIDRIS = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0005'
const CR_ATLANTICO = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0006'
const CR_BOLIVAR = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0007'
const CR_GUAJIRA = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0008'
const GRANITOS = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0009'
const PIES = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0010'
const TECHO = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0011'
const NATURA = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0012'
const SONRISA = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0013'
const ABACO = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c0014'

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
  {
    id: PATRULLA,
    name: 'Patrulla Aérea Civil Colombiana',
    legal_id: 'fuente: patrullaaerea.org',
    website: 'https://www.patrullaaerea.org',
    description:
      'Organización privada sin ánimo de lucro que lleva brigadas de salud a sitios apartados de Colombia.',
    city: 'Bogotá',
    region: 'Bogotá D.C.',
    is_sample: false,
  },
  {
    id: BANCO_CALI,
    name: 'Banco de Alimentos de Cali',
    legal_id: 'fuente: bancodealimentoscali.org',
    website: 'https://www.bancodealimentoscali.org',
    description:
      'Fundación arquidiocesana que recibe alimentos donados y los entrega a población vulnerable de Cali.',
    city: 'Cali',
    region: 'Valle del Cauca',
    is_sample: false,
  },
  {
    id: CALIDRIS,
    name: 'Asociación Calidris',
    legal_id: 'fuente: calidris.org.co',
    website: 'https://calidris.org.co',
    description: 'Asociación que estudia y conserva las aves y sus hábitats en Colombia.',
    city: 'Cali',
    region: 'Valle del Cauca',
    is_sample: false,
  },
  {
    id: CR_ATLANTICO,
    name: 'Cruz Roja Colombiana Seccional Atlántico',
    legal_id: 'fuente: cruzrojaatlantico.org',
    website: 'https://cruzrojaatlantico.org',
    description: 'Seccional de la Cruz Roja Colombiana para el Atlántico.',
    city: 'Barranquilla',
    region: 'Atlántico',
    is_sample: false,
  },
  {
    id: CR_BOLIVAR,
    name: 'Cruz Roja Colombiana Seccional Bolívar',
    legal_id: 'fuente: cruzrojabolivar.org',
    website: 'https://cruzrojabolivar.org',
    description: 'Seccional de la Cruz Roja Colombiana para Bolívar.',
    city: 'Cartagena',
    region: 'Bolívar',
    is_sample: false,
  },
  {
    id: CR_GUAJIRA,
    name: 'Cruz Roja Colombiana Seccional La Guajira',
    legal_id: 'fuente: cruzrojaguajira.org',
    website: 'https://www.cruzrojaguajira.org',
    description: 'Seccional de la Cruz Roja Colombiana para La Guajira.',
    city: 'Riohacha',
    region: 'La Guajira',
    is_sample: false,
  },
  {
    id: GRANITOS,
    name: 'Fundación Granitos de Paz',
    legal_id: 'fuente: granitosdepaz.org.co',
    website: 'https://granitosdepaz.org.co',
    description:
      'Fundación con programas sociales, educativos y culturales en el barrio Olaya Herrera de Cartagena.',
    city: 'Cartagena',
    region: 'Bolívar',
    is_sample: false,
  },
  {
    id: PIES,
    name: 'Fundación Pies Descalzos',
    legal_id: 'fuente: fundacionpiesdescalzos.com',
    website: 'https://www.fundacionpiesdescalzos.com',
    description:
      'Fundación que desarrolla proyectos educativos en colegios de varias regiones de Colombia.',
    // Works nationwide; the pages consulted publish no headquarters.
    city: 'Varias ciudades',
    region: 'Colombia',
    is_sample: false,
  },
  {
    id: TECHO,
    name: 'TECHO Colombia',
    legal_id: 'fuente: colombia.techo.org',
    website: 'https://colombia.techo.org',
    description:
      'Organización que construye viviendas y mejora el hábitat con comunidades de asentamientos informales.',
    city: 'Bogotá',
    region: 'Bogotá D.C.',
    is_sample: false,
  },
  {
    id: NATURA,
    name: 'Fundación Natura',
    legal_id: 'fuente: natura.org.co',
    website: 'https://natura.org.co',
    description:
      'Fundación dedicada a la conservación de la naturaleza, con reservas biológicas y proyectos en varias regiones.',
    city: 'Bogotá',
    region: 'Bogotá D.C.',
    is_sample: false,
  },
  {
    id: SONRISA,
    name: 'Operación Sonrisa Colombia',
    legal_id: 'fuente: operacionsonrisa.org.co',
    website: 'https://operacionsonrisa.org.co',
    description:
      'Fundación que ofrece cirugía y atención integral a niños y niñas con labio fisurado y paladar hendido.',
    // Works nationwide; the pages consulted publish no headquarters.
    city: 'Varias ciudades',
    region: 'Colombia',
    is_sample: false,
  },
  {
    id: ABACO,
    name: 'ABACO, Bancos de Alimentos de Colombia',
    legal_id: 'fuente: abaco.org.co',
    website: 'https://abaco.org.co',
    description: 'Asociación que reúne 26 bancos de alimentos de Colombia.',
    // Works nationwide; the pages consulted publish no headquarters.
    city: 'Varias ciudades',
    region: 'Colombia',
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

/** Whole days from..to: the source gives dates without hours. Spots are never shown for these. */
const wholeDays = (from: string, to: string): PublicCall['sessions'][number] => ({
  starts_at: `${from}T00:00:00-05:00`,
  ends_at: `${to}T23:59:00-05:00`,
  spots_total: 1,
})

/** What an undated call leaves empty unless its source says otherwise (consulted 2026-12-20). */
const UNDATED = {
  is_remote: false,
  address: null,
  lat: null,
  lng: null,
  city: null,
  region: null,
  country: 'CO',
  schedule_type: 'recurring',
  recurrence_text: null,
  duration_hours: null,
  min_age: null,
  cost: null,
  reviewed_on: '2026-12-20',
  source_modified_on: null,
  skills: [],
  languages: [],
  contact: null,
  is_sample: false,
  sessions: [],
} satisfies Partial<PublicCall>

const CRUZ_ROJA_STEPS =
  'Pide autorización escrita de los padres si eres menor de edad, evaluación médica, aprobar el curso de formación básica y no pertenecer a otro organismo de socorro. La página no dice si el curso tiene costo: pregúntalo antes de inscribirte.'

/** The source names five places and does not say what differs between them: one listing for each. */
const PIES_PLACES: [id: string, city: string, region: string][] = [
  ['6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1010', 'Barranquilla', 'Atlántico'],
  ['6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1011', 'Cartagena', 'Bolívar'],
  // For these three the source names the department, not a city; the place is written as given.
  ['6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1012', 'Chocó', 'Chocó'],
  ['6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1013', 'La Guajira', 'La Guajira'],
  ['6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1014', 'Norte de Santander', 'Norte de Santander'],
]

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
    reviewed_on: '2026-12-10',
    source_modified_on: '2025-12-22',
    contact: 'Gestión social: +57 312 501 4578',
    sourceUrl: 'https://www.bancodealimentos.org.co/ayudanos-a-ayudar/voluntariado-corporativo/',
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
    duration_hours: null,
    min_age: 14,
    cost: 'La inscripción y el curso tienen costo; se pagan a la Cruz Roja.',
    skills: ['empatía para trabajar con comunidades'],
    languages: ['es'],
    reviewed_on: '2026-12-20',
    source_modified_on: null,
    contact: 'Teléfono (601) 746 09 09, opción 1 · WhatsApp 317 363 8993',
    sourceUrl: 'https://www.cruzrojabogota.org.co/haztevoluntario',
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
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1003',
    org_id: PATRULLA,
    title: 'Brigadas de salud en regiones apartadas, 2027',
    description:
      'Brigadas médicas y quirúrgicas de tres días en lugares apartados del país. Es solo para profesionales y técnicos de la salud e ingeniería de sistemas; cada brigada publica los perfiles que necesita. Debes tener título, ReTHUS si eres de salud y menos de 70 años. Inscríbete únicamente si puedes viajar en esas fechas. La página no publica el destino de cada brigada.',
    cause: 'health',
    schedule_type: 'one_off',
    recurrence_text: 'La fuente da los días de cada brigada, sin horas ni lugar.',
    skills: ['título en salud o ingeniería de sistemas'],
    contact: 'proyectos@patrullaaerea.org · (601) 221 1353',
    sourceUrl: 'https://www.patrullaaerea.org/brigadas',
    // The year is inferred: each range falls on Friday to Sunday only in 2027.
    sessions: [
      wholeDays('2027-01-29', '2027-01-31'),
      wholeDays('2027-02-26', '2027-02-28'),
      wholeDays('2027-03-12', '2027-03-14'),
      wholeDays('2027-04-23', '2027-04-25'),
      wholeDays('2027-05-21', '2027-05-23'),
      wholeDays('2027-06-25', '2027-06-27'),
    ],
  },
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1004',
    org_id: BANCO_CALI,
    title: 'Voluntariado particular en el Banco de Alimentos de Cali',
    description:
      'Apoyo operativo (selección, aseo, cargue y descargue), administrativo o profesional en el Banco de Alimentos. Puedes ir con frecuencia o de vez en cuando. En el formulario indicas tu edad, tu EPS y los días que tienes disponibles, de lunes a sábado.',
    cause: 'hunger_poverty',
    address: 'Calle 24 # 6-103, barrio San Nicolás',
    city: 'Cali',
    region: 'Valle del Cauca',
    contact: 'info@bancalimentos.org · (602) 881 2066',
    sourceUrl: 'https://www.bancodealimentoscali.org/voluntarios/',
    source_modified_on: '2022-12-19',
  },
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1005',
    org_id: CALIDRIS,
    title: 'Conservación de aves: trabajo de campo y de oficina',
    description:
      'Acompaña salidas de campo con investigadores o ayuda en la oficina a organizar fotografías, datos y documentos. Pide ser mayor de 18 años, tener buen estado de salud, seguro médico o EPS vigente y tiempo disponible, y vivir en Cali. Para postularte envía tu hoja de vida y tu horario por correo.',
    cause: 'environment',
    city: 'Cali',
    region: 'Valle del Cauca',
    min_age: 18,
    contact: 'calidris@calidris.org.co',
    sourceUrl: 'https://calidris.org.co/voluntariado/',
    source_modified_on: '2024-07-07',
  },
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1006',
    org_id: CR_ATLANTICO,
    title: 'Voluntariado Cruz Roja en Barranquilla',
    description: `Únete a Socorrismo, Juventud o Damas Grises para atender emergencias y acompañar a comunidades. La edad mínima depende del grupo: 7 años en infantiles, 10 en prejuveniles, 13 en juveniles y 18 en Socorrismo y Damas Grises. ${CRUZ_ROJA_STEPS}`,
    cause: 'emergencies',
    address: 'Calle 65 # 34-33 (sede)',
    city: 'Barranquilla',
    region: 'Atlántico',
    min_age: 7,
    sourceUrl: 'https://cruzrojaatlantico.org/voluntariado/',
    source_modified_on: '2025-07-21',
  },
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1007',
    org_id: CR_BOLIVAR,
    title: 'Voluntariado Cruz Roja en Cartagena',
    description: `Únete a Socorrismo, Juventud o Damas Grises para atender emergencias y acompañar a comunidades. La edad mínima depende del grupo: 7 años en Juventud y 18 en Socorrismo y Damas Grises. ${CRUZ_ROJA_STEPS}`,
    cause: 'emergencies',
    address: 'Calle 30 # 44D-71, barrio España (sede)',
    city: 'Cartagena',
    region: 'Bolívar',
    min_age: 7,
    contact: 'bolivar@cruzrojacolombiana.org',
    sourceUrl: 'https://cruzrojabolivar.org/voluntariado/',
    source_modified_on: '2025-11-05',
  },
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1008',
    org_id: CR_GUAJIRA,
    title: 'Voluntariado Cruz Roja en La Guajira',
    description: `Únete a Juventud, Socorrismo o Damas Grises para atender emergencias y acompañar a comunidades. La edad mínima depende del grupo: 7 años en infantiles, 10 en prejuveniles, 13 en juveniles y 18 en Socorrismo y Damas Grises. ${CRUZ_ROJA_STEPS}`,
    cause: 'emergencies',
    address: 'Calle 15 # 8-69 (sede)',
    city: 'Riohacha',
    region: 'La Guajira',
    min_age: 7,
    contact: 'atencionalcliente.guajira@cruzrojacolombiana.org',
    sourceUrl: 'https://www.cruzrojaguajira.org/hazte-voluntario/',
    source_modified_on: '2025-03-28',
  },
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1009',
    org_id: GRANITOS,
    title: 'Arte, deporte y educación en el barrio Olaya Herrera',
    description:
      'Apoya uno de los programas de la fundación en Cartagena: artes plásticas, centro de aprendizaje, danza, escuelas deportivas o patios productivos. En el formulario eliges el programa y propones el periodo y el horario. También pueden inscribirse grupos.',
    cause: 'education',
    address: 'Calle 34 # 51-27, Rafael Núñez, Olaya Herrera',
    city: 'Cartagena',
    region: 'Bolívar',
    // The only address the geocoder matched exactly (Amazon Location, PointAddress).
    lat: 10.40985,
    lng: -75.49849,
    recurrence_text: 'Tú propones el periodo y el horario.',
    sourceUrl: 'https://granitosdepaz.org.co/personas/',
    source_modified_on: '2024-05-20',
  },
  ...PIES_PLACES.map(([id, city, region]): PublicCall => ({
    ...UNDATED,
    id,
    org_id: PIES,
    title: `Apoyo en colegios Pies Descalzos: ${city}`,
    description:
      'Acompaña al equipo de la fundación en colegios con actividades de idiomas, lectura y tecnología, artes y deporte o apoyo psicosocial. Pide ser mayor de edad, tener al menos dos meses disponibles y un nivel B1-B2 de español. No es remunerado; la fundación ayuda a encontrar alojamiento.',
    cause: 'education',
    city,
    region,
    min_age: 18,
    languages: ['es'],
    sourceUrl: 'https://www.fundacionpiesdescalzos.com/voluntariado-fpd',
  })),
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1015',
    org_id: TECHO,
    title: 'Registro para apoyar la emergencia por los sismos',
    description:
      'TECHO reúne una lista de personas dispuestas a ayudar en centros de acopio, logística y próximas construcciones. Al registrarte indicas tu ciudad y, cuando haya una actividad, te escriben con los detalles. Registrarte no asegura una fecha ni un cupo.',
    cause: 'emergencies',
    recurrence_text: 'Avisan por correo cuando haya una actividad.',
    contact: 'info.colombia@techo.org',
    sourceUrl: 'https://sites.google.com/techo.org/intranetvoluntariostechocol/inicio',
  },
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1016',
    org_id: NATURA,
    title: 'Voluntariado profesional en conservación',
    description:
      'Para profesionales que quieran aportar a proyectos ambientales. Hay tres perfiles: técnico (biología, ecología, ingeniería ambiental y afines) en proyectos y reservas del país; administrativo o financiero en la sede de Bogotá, y comunicaciones (periodismo, publicidad, diseño y afines). No es remunerado y entregan certificación.',
    cause: 'environment',
    skills: ['título profesional en un área afín'],
    contact: 'fundacionnatura@natura.org.co',
    sourceUrl: 'https://natura.org.co/voluntariados/',
    source_modified_on: '2024-12-11',
  },
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1017',
    org_id: SONRISA,
    title: 'Programas de cirugía para niños con labio fisurado',
    description:
      'Solo para profesionales de la salud e ingeniería biomédica: anestesia, pediatría, enfermería, cirugía plástica, instrumentación, psicología y otras áreas. Debes poder acompañar al menos dos programas al año en cualquier región, asistir a una inducción virtual, entregar todos los documentos profesionales y firmar el acuerdo de voluntariado.',
    cause: 'health',
    recurrence_text:
      'Hay programas cada mes, de miércoles a domingo; la fuente no publica las fechas.',
    skills: ['título en salud o ingeniería biomédica'],
    sourceUrl: 'https://operacionsonrisa.org.co/hazte-voluntario/',
    source_modified_on: '2026-09-02',
  },
  {
    ...UNDATED,
    id: '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1018',
    org_id: ABACO,
    title: 'Red de voluntarios de los bancos de alimentos',
    description:
      'Te registras una sola vez y te llaman cuando necesiten ayuda en tu ciudad, por ejemplo en una emergencia. En cada ocasión decides si puedes participar. La red reúne 26 bancos de alimentos de todo el país.',
    cause: 'hunger_poverty',
    recurrence_text: 'Te llaman cuando necesiten ayuda en tu ciudad.',
    contact: 'contactenos@abaco.org.co',
    sourceUrl: 'https://donahoy.abaco.org.co/voluntarios-paid-1',
  },
]
