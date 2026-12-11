# Una Mano: home y navbar "Cartel" (opción C) · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La home y su navbar se ven como el artboard C (`project/OptionC.dc.html`), con datos reales. Hay dos modos: Voluntarios (`/`) y Organizaciones (`/para-organizaciones`).

**Architecture:**

- `CartelHome({ locale, audience })` es un componente de servidor. Lo renderizan dos páginas delgadas.
- La navbar (cliente) decide el modo por `usePathname`.
- La única isla de cliente nueva es `MapExplorer`, para las píldoras de causa y el buscador de tres partes.
- La lógica pura vive en `landing-data.ts`, `audience.ts` y `explore.ts`, con pruebas.

**Tech Stack:** Next.js 16.5 (App Router), React 19.3, next-intl, Tailwind 4 y Vitest. Sin dependencias nuevas.

**Spec:** [`docs/superpowers/specs/2026-12-11-una-mano-home-cartel-design.md`](../specs/2026-12-11-una-mano-home-cartel-design.md). Referencia visual: https://claude.ai/artifact/VMRQ6Ee3TdYZBJBLx8N6Rd (artboard `OptionC.dc.html`). Sistema: `DESIGN.md`.

## Global Constraints

- **Rama:** `feat/home-cartel` desde `main` actualizado. Nunca se commitea en `main`.
- **Commits:** asunto en minúsculas (`feat(landing): …`), terminando con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Checks antes de cada commit:** `npm run typecheck && npm run lint && npm test`. Al final también `npm run build`.
- **Lint:** nada de números en template literals sin `String()`, y hay que respetar `noUncheckedIndexedAccess`.
- **Vitest** solo corre `*.test.ts`.
- **Textos:** todo texto nuevo va en `messages/es.json` y `messages/en.json`, con las mismas claves. `src/i18n/messages.test.ts` lo verifica.
  - Las claves que dejan de usarse se borran de los dos archivos.
  - Copia en español: la de C, tal cual se cita en este plan.
- **CSS:** en `globals.css` se usan las variables de `:root` (`--foreground`, `--card`, …) o hex, nunca las de `@theme inline`.
- **Foco:** sobre índigo el foco es sol, por la regla `.bg-indigo :focus-visible`. Todo contenedor índigo lleva la clase `bg-indigo`, incluida la navbar de la home.
- **Insignia** "Convocatoria pública": `bg-danger text-white dark:text-ink`. Insignia "Ejemplo": `bg-sun text-ink`.
- **Movimiento:** se anima solo `transform` y `opacity`, y todo se apaga con `prefers-reduced-motion`.
- **Servidor local:** el del usuario, en `http://localhost:3002`. No correr `seed:local`.

## Review Focus

1. **Backend caído** (`getLandingData` → vacío): el hero se ve completo, la fila de tarjetas no aparece, el mapa sale sin tarjeta de convocatoria y no hay error. Lo cubren las pruebas de `stickerCards([])` y `mapPins([])` en el Task 2 y la revisión del Task 6.
2. **Fecha de noche en Bogotá** (después de las 19:00, cuando en UTC ya es mañana): "Este fin de semana" y "Próximos 7 días" usan el día de Bogotá. Lo cubre la prueba `dateRange` de cruce UTC en el Task 2.
3. **El modo organizaciones en teléfono:** el selector se ve y se puede usar a 390 px en las dos rutas. Lo cubre la captura de teléfono del Task 6.
4. **Foco con teclado sobre índigo:** el selector de la navbar, los selects, las píldoras y los botones muestran el anillo sol. Lo cubre el recorrido con Tab del Task 6, más la clase `bg-indigo` en la navbar (Task 1).
5. **Títulos largos** (las filas locales "Huerta T6 …" y los nombres largos de organización): las tarjetas sticker y la tarjeta del mapa no se desbordan (`line-clamp-3` en el título, `truncate` en la organización). Lo cubren el Task 3 y la captura del Task 6.

---

### Task 0: Rama

- [ ] **Paso 1.** `git switch main && git pull && git switch -c feat/home-cartel`.
- [ ] **Paso 2.** Copiar el spec y este plan a la rama y commitearlos: `docs(landing): cartel home design and plan`.

### Task 1: Audiencia y navbar

**Files:**

- Create: `src/features/landing/audience.ts`, `src/features/landing/audience.test.ts`
- Modify: `src/components/site-header.tsx`, `src/components/site-footer.tsx`, `messages/es.json`, `messages/en.json`

**Interfaces:**

- Produces:
  - `export type Audience = 'vol' | 'org'`
  - `export const ORG_PATH = '/para-organizaciones'`
  - `export function isLanding(pathname: string): boolean`

- [ ] **Paso 1.** Prueba en `audience.test.ts`:

```ts
test('both audience routes are the landing', () => {
  expect(isLanding('/')).toBe(true)
  expect(isLanding('/para-organizaciones')).toBe(true)
  expect(isLanding('/organizacion')).toBe(false)
  expect(isLanding('/buscar')).toBe(false)
})
```

- [ ] **Paso 2.** Correr `npx vitest run src/features/landing/audience.test.ts`. Debe fallar porque el módulo no existe.
- [ ] **Paso 3.** Implementar `audience.ts` y correr la prueba otra vez. Debe pasar.
- [ ] **Paso 4.** En `site-footer.tsx`, cambiar `usePathname() === '/'` por `isLanding(usePathname())`.
- [ ] **Paso 5.** En `site-header.tsx`, primera parte:
  - `onLanding = isLanding(pathname)` y `audience = pathname === ORG_PATH ? 'org' : 'vol'`.
  - En la home, el `<header>` lleva `absolute inset-x-0 top-0 z-10 bg-indigo text-white`, sin borde (hoy es `fixed`). Fuera de la home no cambia.
  - Borrar el `<nav>` de secciones (`#como-funciona`, `#convocatorias`, `#preguntas`).
- [ ] **Paso 6.** En `site-header.tsx`, el selector (solo en la home):
  - Es un `<nav aria-label={t('audience')}>` con dos `Link` en píldora dentro de un contenedor `rounded-full border border-white/20 bg-white/10 p-1`: "Voluntarios" → `/` y "Organizaciones" → `ORG_PATH`.
  - El activo lleva `aria-current="page"`, `bg-white text-ink`. Medidas: alto 40 px, 15 px, 600.
  - En escritorio va centrado entre el logo y las acciones.
  - Bajo `md`, el contenedor del header hace `flex-wrap`, el selector pasa a `order-last w-full` en su propia fila con los dos enlaces a mitad cada uno, y el alto deja de ser fijo.
- [ ] **Paso 7.** En `site-header.tsx`, el CTA `btn btn-sun hidden md:inline-flex`:
  - `audience === 'vol'`: `tl('primary')` → `/buscar`.
  - `audience === 'org'`: `t('registerOrganization')` → `/organizacion/registro`.
- [ ] **Paso 8.** Mensajes:
  - Agregar en `header`: `audience` ("Soy" / "I am"), `volunteers` ("Voluntarios" / "Volunteers") y `organizations` ("Organizaciones" / "Organizations").
  - Borrar `header.sections`, `header.how`, `header.calls` y `header.faq`.
- [ ] **Paso 9.** Correr los checks y commitear: `feat(header): audience switch and transparent landing nav`.

### Task 2: Lógica pura de la home

**Files:**

- Modify: `src/features/landing/landing-data.ts`, `src/features/landing/landing-data.test.ts`
- Create: `src/features/landing/explore.ts`, `src/features/landing/explore.test.ts`

**Interfaces:**

- Produces (`landing-data.ts`):
  - `export function stickerCards(d: Pick<LandingData, 'publicCalls' | 'preview'>): SearchResult[]`: `publicCalls` primero, luego `preview`, sin repetir `id`, máximo 6.
  - `export interface MapPin { id: string; cause: Cause; x: number; y: number }`, con `x` e `y` en % (0–100) de la imagen.
  - `export const MAP = { width: 880, height: 540 }` y `export const MAP_ZOOM = 12`, movidos desde `app-mock.tsx`.
  - `export function mapPins(rows: SearchResult[]): MapPin[]`: excluye `is_sample` y lat/lng nulos, proyecta con `projectPin(DEFAULT_CENTER, MAP_ZOOM, MAP, …)`, conserva solo los que quedan a más de 8 px del borde (el filtro de `app-mock.tsx`) y pasa a %.
  - `export function mapUrl(key: string | undefined): string | null`: la URL de Amazon Location que hoy arma `app-mock.tsx`, o `null` sin clave.
- Produces (`explore.ts`):
  - `export type When = 'any' | 'weekend' | 'week' | 'month'`
  - `export function dateRange(when: When, now: Date): { from?: string; to?: string }`: días `YYYY-MM-DD` en Bogotá (UTC−5 fijo, sin horario de verano).
  - `export function exploreQuery(s: { cause?: Cause; radiusKm: number; when: When }, now: Date): string`: arma `toSearchParams(patchFilters({ radiusKm: DEFAULT_RADIUS_KM, mode: 'any' }, { cause, radiusKm, mode: 'onsite', ...dateRange(when, now) })).toString()`.

- [ ] **Paso 1.** Pruebas nuevas en `landing-data.test.ts`:

```ts
const r = (id: string, extra: object = {}) => ({ id, is_sample: false, lat: 4.6097, lng: -74.0817, cause: 'animals', ...extra }) as unknown as SearchResult

test('sticker cards: public calls first, no repeats, at most 6', () => {
  const ids = stickerCards({ publicCalls: [r('p1'), r('p2')], preview: [r('p1'), r('a'), r('b'), r('c'), r('d'), r('e')] }).map((x) => x.id)
  expect(ids).toEqual(['p1', 'p2', 'a', 'b', 'c', 'd'])
  expect(stickerCards({ publicCalls: [], preview: [] })).toEqual([])
})

test('map pins: centre at 50/50, samples and far or unplaced rows left out', () => {
  const pins = mapPins([r('c'), r('s', { is_sample: true }), r('far', { lat: 6.25, lng: -75.56 }), r('none', { lat: null, lng: null })])
  expect(pins).toEqual([{ id: 'c', cause: 'animals', x: 50, y: 50 }])
  expect(mapPins([])).toEqual([])
})

test('map url needs a key', () => {
  expect(mapUrl(undefined)).toBeNull()
  expect(mapUrl('k')).toContain('zoom=12')
})
```

- [ ] **Paso 2.** Pruebas en `explore.test.ts`. El 2026-12-14 es lunes, el 19 sábado y el 20 domingo:

```ts
const at = (iso: string) => new Date(iso)

test('weekend is the coming Saturday and Sunday, in Bogotá', () => {
  expect(dateRange('weekend', at('2026-12-14T15:00:00Z'))).toEqual({ from: '2026-12-19', to: '2026-12-20' })
  expect(dateRange('weekend', at('2026-12-19T15:00:00Z'))).toEqual({ from: '2026-12-19', to: '2026-12-20' })
  expect(dateRange('weekend', at('2026-12-20T15:00:00Z'))).toEqual({ from: '2026-12-20', to: '2026-12-20' })
})

test('late evening in Bogotá is still that day, although UTC is already tomorrow', () => {
  // 22:00 Monday in Bogotá = 03:00 Tuesday UTC
  expect(dateRange('week', at('2026-12-15T03:00:00Z'))).toEqual({ from: '2026-12-14', to: '2026-12-20' })
  // 22:00 Saturday in Bogotá: the weekend is still today and tomorrow
  expect(dateRange('weekend', at('2026-12-20T03:00:00Z'))).toEqual({ from: '2026-12-19', to: '2026-12-20' })
})

test('month runs to its last day; any adds no dates', () => {
  expect(dateRange('month', at('2026-12-14T15:00:00Z'))).toEqual({ from: '2026-12-14', to: '2026-12-31' })
  expect(dateRange('month', at('2028-02-10T15:00:00Z'))).toEqual({ from: '2028-02-10', to: '2028-02-29' })
  expect(dateRange('any', at('2026-12-14T15:00:00Z'))).toEqual({})
})

test('explore query is onsite with the chosen filters', () => {
  const now = at('2026-12-14T15:00:00Z')
  expect(exploreQuery({ radiusKm: 10, when: 'any' }, now)).toBe('mode=onsite')
  expect(exploreQuery({ cause: 'animals', radiusKm: 25, when: 'weekend' }, now)).toBe(
    'radius=25&cause=animals&mode=onsite&from=2026-12-19&to=2026-12-20',
  )
})
```

- [ ] **Paso 3.** Correr `npx vitest run src/features/landing`. Debe fallar porque las funciones no existen.
- [ ] **Paso 4.** Implementar las funciones de las interfaces. Para `dateRange`: correr `now` −5 h y leer los getters UTC, y sumar días con `Date.UTC`. Último día del mes: `new Date(Date.UTC(y, m + 1, 0))`.
- [ ] **Paso 5.** Correr `npx vitest run src/features/landing`. Debe pasar.
- [ ] **Paso 6.** Correr los checks. `app-mock.tsx` todavía existe en este punto: hay que importarle `MAP`, `MAP_ZOOM` y `mapUrl` para que compile.
- [ ] **Paso 7.** Commit: `feat(landing): sticker cards, map pins and explore dates`.

### Task 3: `CartelHome`: hero, tarjetas, bloque editorial, banda y pie

**Files:**

- Create: `src/features/landing/cartel-home.tsx`, `src/app/[locale]/para-organizaciones/page.tsx`
- Modify: `src/app/[locale]/page.tsx`, `src/app/globals.css`, `messages/es.json`, `messages/en.json`

**Interfaces:**

- Consumes: `Audience` y `ORG_PATH` (Task 1); `getLandingData` y `stickerCards` (Task 2); `Manito`; `CAUSES` y `CAUSE_COLORS`.
- Produces: `export async function CartelHome({ locale, audience }: { locale: Locale; audience: Audience })`. Renderiza `<main className="landing">` más `<footer className="closing">`. En el Task 4 se inserta la sección del mapa entre el bloque editorial y la banda.

- [ ] **Paso 1.** Páginas delgadas:
  - `page.tsx` conserva `generateMetadata` (`metaTitle` y `metaDescription`) y `dynamic = 'force-dynamic'`, y renderiza `<CartelHome locale={locale} audience="vol" />`.
  - `para-organizaciones/page.tsx` es igual, con `orgMetaTitle` y `orgMetaDescription`, y `audience="org"`.
  - El helper `asLocale` se mueve a `cartel-home.tsx` y se exporta para las dos páginas.
- [ ] **Paso 2.** Hero: `<section className="bg-indigo text-white" data-enter>`.
  - Padding superior: `calc(var(--nav) + 72px)` en escritorio y `calc(var(--nav) + 56px + 32px)` bajo `md`, por la segunda fila del selector.
  - Padding inferior: `pb-[200px]` si hay tarjetas, `pb-16` si no.
  - `h1` en Outfit 800 con `style={{ fontSize: 'clamp(56px, 10vw, 128px)', lineHeight: 0.95 }}` y `flex flex-wrap items-center gap-x-7`:
    - `t(audience === 'org' ? 'heroLine1Org' : 'heroLine1Vol')`.
    - `<span className="sr-only">{t('heroHand')}</span>`.
    - `<Manito pose="saluda" className="w-24 md:w-[170px]" />` (decorativa).
    - `<span className="basis-full">{t('heroLine2')}</span>`.
  - Fila inferior en `flex flex-wrap items-end justify-between gap-8`:
    - Texto de entrada `t(audience === 'org' ? 'heroLeadOrg' : 'heroLeadVol')`, 21 px, `text-white/85`, `max-w-[30em]`.
    - Acción, que se describe en el paso 3.
- [ ] **Paso 3.** La acción del hero:
  - **`vol`:** formulario GET a `` `/${locale}/buscar` `` en píldora `bg-white text-ink [color-scheme:light]` de 68 px de alto (sin `text-ink`, el select heredaría el blanco del hero), `max-w-[560px]` y ancho completo en teléfono. Contiene:
    - `<label className="sr-only" htmlFor="hero-cause">{t('heroCauseLabel')}</label>`.
    - `<select id="hero-cause" name="cause">`, sin borde y con texto de 18 px. Opciones: `''` → `ts('anyCause')`, luego cada `CAUSES` → `tc(c)`.
    - Botón submit `btn btn-sun` con el ícono de lupa (SVG de C) y `t('heroSearch')`.
  - **`org`:** `<Link href="/organizacion/registro" className="btn btn-sun">` con `t('registerOrg')`, a 68 px de alto.
- [ ] **Paso 4.** Fila de tarjetas, solo si `stickerCards(data).length > 0`:
  - `<section aria-label={t('stickersLabel')} className="wrap relative z-[1] -mt-[150px]">` con `<ul>` horizontal: `flex gap-5 overflow-x-auto pt-2 pb-5 [scroll-snap-type:x_mandatory]`. El `pt-2` es para que `overflow` no recorte el `lift` al pasar el mouse.
  - Cada tarjeta es un `<li className="[scroll-snap-align:start] flex-none w-[280px] md:w-[300px]">` que contiene un `Link` `lift` a `/voluntariados/[id]`.
  - Estilo del enlace: `rounded-3xl border-2 border-foreground bg-card text-foreground`, con sombra `3px 3px 0` en teléfono y `6px 6px 0 var(--foreground)` desde `md`.
  - **Franja superior:** 120 px, fondo `color-mix(in srgb, ${CAUSE_COLORS[c]} 15%, var(--card))`, `tc(cause)` abajo a la izquierda, y arriba a la derecha un cuadro de 40 px con el color de la causa y el ícono de pin blanco de C.
  - **Cuerpo:**
    - La insignia: `ts('publicCall')` si hay `source_url`, `ts('sample')` si `is_sample`, o ninguna.
    - El título en Outfit 700, 21 px, `line-clamp-3`.
    - `org_name` en `text-muted truncate`.
- [ ] **Paso 5.** Bloque editorial: `<section className="wrap flex flex-wrap gap-14 py-24">`.
  - A la izquierda, un `h2` con `t('editorialTitle')`, Outfit 800, `clamp(36px, 5vw, 56px)`, `flex-[1_1_520px]`.
  - A la derecha, un `<ol>` (`flex-[1_1_380px]`) con tres `li`. Cada uno lleva `border-t-2 border-foreground` (el último además `border-b-2`), "→" en Outfit 800 de color `text-indigo dark:text-sun` (aria-hidden), un `h3` (`stepNTitle`) y un `p` (`stepNBody`, `text-muted`).
- [ ] **Paso 6.** Banda amarilla: `<section className="wrap pb-24">` con un div `rounded-[36px] border-2 border-ink bg-sun text-ink p-10 md:px-12`, sombra `8px 8px 0 #141833` (fija también en oscuro) y `flex flex-wrap items-center gap-8`. Contiene:
  - `<Manito pose="celebra" className="w-32 md:w-[170px]" />`.
  - `h2` con `t('orgBandTitle')` (38 px, 800) y `p` con `t('orgBandBody')`.
  - `Link` con `btn btn-primary` y `t('registerOrg')` → `/organizacion/registro`.
  - En teléfono se apila y el botón ocupa todo el ancho.
- [ ] **Paso 7.** Pie: `<footer className="closing bg-indigo text-white">`. Conserva la estructura del pie actual, con estos cambios:
  - `h2` con `t('closeTitle')`, sin `closeLead`.
  - CTA `btn btn-sun` (antes `btn-primary`).
  - El punto del logo gigante en `text-sun`.
  - Enlaces: Buscar, Favoritos, `tp('privacy')`, `t('credits')` y `BRAND · año`.
- [ ] **Paso 8.** Borrar de `page.tsx` las secciones viejas (`#como-funciona`, `#convocatorias`, `#confianza`, `#preguntas`), el componente `Photo` y el uso de `AppMock`. Las fotos de `public/landing/` y `credits.json` se quedan, porque `/creditos` las importa.
- [ ] **Paso 8b.** Datos sin uso. La home ya no lee `sample`, `total`, `places` ni `callCount` (comprobarlo con `grep -rn "data\.\(sample\|total\|places\|callCount\)" src`).
  - Quitarlos de `LandingData`, de `EMPTY` y de `getLandingData`, junto con la llamada a `listPlaces`, que es un RPC de más en cada visita.
  - En `landing-data.test.ts`, el primer caso pasa a verificar solo `preview`, `pins` y `publicCalls`, y el caso de error espera `{ preview: [], pins: [], publicCalls: [] }`.
  - El `fakeClient` puede quedarse como está.
- [ ] **Paso 9.** En `globals.css`:
  - Borrar las reglas de alto fijo de la home: `.landing > section`, `.landing + footer.closing`, `.landing > section.hero` y sus media queries, con `--h`, `--hm` y `--ht`.
  - Borrar `--padt` y `--padb` si no quedan usos (comprobar con `grep -rn "padt\|padb" src`).
  - Conservar `.wrap`, `--nav`, `--gut`, `data-enter` y `lift`.
  - Agregar un padding vertical al pie (`py-14`).
- [ ] **Paso 10.** Mensajes en `landing`. La copia en español es la de C; el inglés lo escribe quien construya.
  - `heroLine1Vol` "Echa una".
  - `heroLine1Org` "Pide una".
  - `heroHand` "mano".
  - `heroLine2` "cerca de ti.".
  - `heroLeadVol` "Voluntariados verificados en tu barrio, con fecha, lugar y quién organiza. Para buscar no necesitas cuenta.".
  - `heroLeadOrg` "Publica tus voluntariados con fechas y cupos, y recibe postulaciones de gente que vive cerca.".
  - `heroCauseLabel` "Qué quieres hacer".
  - `heroSearch` "Buscar".
  - `registerOrg` "Registrar organización".
  - `stickersLabel` "Voluntariados cerca".
  - `editorialTitle` "Voluntariados verificados, con fecha, lugar y quién organiza.".
  - `step1Title` "Busca por cercanía" y `step1Body` "De 1 a 100 km, por causa y por fecha. Sin cuenta.".
  - `step2Title` "Postúlate a una fecha" y `step2Body` "Dejas un mensaje y la organización te responde por correo.".
  - `step3Title` "Recibe un recordatorio" y `step3Body` "Un correo 24 horas antes de tu sesión aprobada.".
  - `orgBandTitle` "¿Tienes una organización?".
  - `orgBandBody` "Registra tu organización, publica tus voluntariados y recibe postulaciones con cupos y recordatorios.".
  - `orgMetaTitle` y `orgMetaDescription` (para organizaciones, con `BRAND`).
  - `closeTitle` pasa a "Tu próxima mañana de sábado puede servirle a alguien.".
  - `credits` pasa a "Créditos" / "Credits", como en C: la home ya no muestra fotos, y la página `/creditos` lleva su propio título.
  - Borrar las claves de `landing` que queden sin uso: `h1`, `lead`, `secondary`, `how*`, `calls*`, `trust*`, `faq*`, `badgesLabel`, `closeLead`. Comprobar cada una con `grep -rn "'<clave>'" src`. Las `mock*` se borran en el Task 4.
- [ ] **Paso 11.** Correr los checks y abrir `http://localhost:3002/es` y `/es/para-organizaciones`. Debe verse el hero, las tarjetas montadas, el bloque editorial, la banda y el pie, sin la regla de 100svh.
- [ ] **Paso 12.** Commit: `feat(landing): cartel hero, sticker row, editorial, org band and footer`.

### Task 4: "Explora en el mapa"

**Files:**

- Create: `src/features/landing/map-explorer.tsx` (`'use client'`)
- Delete: `src/features/landing/app-mock.tsx`
- Modify: `src/features/landing/cartel-home.tsx`, `src/app/globals.css` (si hace falta), `messages/es.json`, `messages/en.json`

**Interfaces:**

- Consumes: `MapPin`, `MAP`, `mapPins` y `mapUrl` (Task 2); `When` y `exploreQuery` (Task 2); `useRouter` de `@/i18n/navigation`; `CAUSES` y `CAUSE_COLORS`.
- Produces:
  - `export function MapExplorer({ pins, mapSrc, call, mascot }: { pins: MapPin[]; mapSrc: string | null; call: { id: string; title: string; org_name: string; cause: Cause } | null; mascot: React.ReactNode })`.
  - `CartelHome` lo renderiza con `pins={mapPins(data.pins)}`, `mapSrc={mapUrl(publicEnv.LOCATION_API_KEY)}`, `call={data.publicCalls[0] ?? null}` y `mascot={<Manito pose="senala" className="w-[140px]" />}`.

- [ ] **Paso 1.** La sección en `CartelHome`, entre el bloque editorial y la banda: `<section className="wrap pb-14">` contiene `<div className="bg-indigo rounded-[40px] p-6 md:p-14 text-white flex flex-wrap items-center gap-12">` y, dentro, `<MapExplorer … />`. `MapExplorer` devuelve los dos lados como hermanos.
- [ ] **Paso 2.** Lado izquierdo (`flex-[1_1_560px] min-w-0 flex flex-col gap-6`):
  - `h2` con `t('mapTitle')`, Outfit 800, `clamp(36px, 5vw, 56px)`.
  - `p` con `t('mapLead')`, `text-white/85`.
  - Buscador `<form role="search">` en `bg-white text-ink [color-scheme:light]`: en escritorio es una píldora de padding 8 px con sombra `0 18px 40px rgba(8,12,40,.3)`; en teléfono, tarjeta `rounded-3xl` con los campos apilados.
    - Tres campos, cada uno con `<label>` visible de 13 px y 600 y un `<select>` de 16 px sin borde:
      - **Qué:** `ts('anyCause')` + `CAUSES`, controlado por el estado `cause`.
      - **Dónde:** 5, 10, 25 y 50 km con `t('mapRadius', { km })`. El valor por defecto es 10.
      - **Cuándo:** `whenAny`, `whenWeekend`, `whenWeek` y `whenMonth`.
    - Entre los campos van divisores de 1 px `#e2e4f0` en escritorio.
    - Botón submit redondo de 58 px (ancho completo con texto en teléfono), `bg-sun text-ink border-2 border-ink`, con `aria-label={t('mapSearch')}`.
    - `onSubmit`: `preventDefault()` y luego `router.push(`/buscar?${exploreQuery({ cause, radiusKm, when }, new Date())}`)`.
  - Píldoras: `<div role="group" aria-label={t('mapCauses')} className="flex flex-wrap gap-2">`, con un `<button type="button" aria-pressed>` por causa (40 px, 14 px, 600).
    - Inactiva: `bg-white/10 border-2 border-white/20 text-white`. Activa: `bg-white border-white text-ink`.
    - Punto de 10 px con el color de la causa y `box-shadow: 0 0 0 2px #fff`.
    - `onClick`: `setCause(on ? undefined : c)`.
- [ ] **Paso 3.** Lado derecho (`flex-[1_1_400px] min-w-0 relative pt-9`):
  - `mascot` en `absolute -top-10 right-[-6px] z-[2]` (aria-hidden ya lo trae Manito).
  - Panel `relative h-80 md:h-[460px] overflow-hidden rounded-[28px] border-2 border-ink bg-[#eef0f6]` con sombra `8px 8px 0 #ffd21f`.
  - Dentro, la caja de cobertura de `app-mock.tsx`, con `aria-hidden` (solo ella: la tarjeta de convocatoria queda fuera de esa caja, porque un enlace dentro de `aria-hidden` falla en accesibilidad): `[container-type:size]` y el div centrado con `width: max(100cqw, 100cqh * MAP.width/MAP.height)` y `aspectRatio`. Contiene:
    - `<img src={mapSrc}>`, si hay `mapSrc`.
    - Los pines como `span` de 14 px con `border-2 border-white`, en `left: x%` y `top: y%`.
    - El círculo punteado: SVG `viewBox="0 0 100 100"` con `circle cx=50 cy=50 r=34` y `stroke="#1e2a78" stroke-dasharray="1.2 1.4" fill="rgba(30,42,120,.06)"`, más el punto central `#3346c9`, aria-hidden.
  - Pines atenuados: `opacity: cause && pin.cause !== cause ? 0.18 : 1`, con `transition-opacity duration-200 motion-reduce:transition-none`.
  - Si hay `call`: un `Link` a `/voluntariados/[call.id]` en `absolute inset-x-4 bottom-4 rounded-[20px] border-2 border-ink bg-white p-4 text-ink`. Lleva `tc(call.cause)` con el color de la causa, la insignia `ts('publicCall')`, el título en Outfit 700 de 19 px (`line-clamp-2`) y `org_name` (`truncate`, `#4b5079`).
  - Los pines no son interactivos.
- [ ] **Paso 4.** Borrar `app-mock.tsx`, que ya no tiene usos (comprobar con `grep -rn "app-mock\|AppMock" src`), y las claves `landing.mock*`.
- [ ] **Paso 5.** Mensajes en `landing`:
  - `mapTitle` "Explora en el mapa".
  - `mapLead` "Elige una causa, un radio y una fecha. El mapa muestra qué hay cerca y quién lo organiza.".
  - `mapWhat` "Qué", `mapWhere` "Dónde" y `mapWhen` "Cuándo".
  - `mapRadius` "A {km} km del centro de Bogotá".
  - `whenAny` "Cualquier fecha", `whenWeekend` "Este fin de semana", `whenWeek` "Próximos 7 días" y `whenMonth` "Este mes".
  - `mapCauses` "Causas" y `mapSearch` "Buscar".
- [ ] **Paso 6.** Correr los checks. En `http://localhost:3002/es`:
  - Elegir "Animales" en las píldoras: cambia "Qué" y se atenúan los demás pines.
  - Buscar con 25 km y fin de semana: debe llevar a `/es/buscar?radius=25&cause=animals&mode=onsite&from=…&to=…`.
- [ ] **Paso 7.** Commit: `feat(landing): explore on the map with cause pills`.

### Task 5: `DESIGN.md`

**Files:** Modify: `DESIGN.md` (secciones Componentes, Mascota y Formas).

- [ ] **Paso 1.** Botón sol: "Acción principal sobre superficies índigo: CTA de la navbar de la home, buscadores del hero y del mapa, CTA del pie". Se quita "es el único botón amarillo del sitio".
- [ ] **Paso 2.** Mascota, "Dónde nunca":
  - Agregar la excepción: "En la home aparece en el hero (`saluda`), en la esquina del panel del mapa sin tapar pines (`senala`) y en la banda de organizaciones (`celebra`)".
  - Ajustar "Sobre el mapa" y "Más de una vez por pantalla" para que digan "salvo en la home".
- [ ] **Paso 3.** Componentes: agregar "Navbar de la home": transparente sobre el hero (`bg-indigo`, no fija), con el selector Voluntarios / Organizaciones (`/` y `/para-organizaciones`, `aria-current`) y el CTA sol que cambia con el modo. En teléfono el selector va en una segunda fila.
- [ ] **Paso 4.** Formas, "Sombra sticker": agregar que las tarjetas de la fila de la home también la llevan, y que la banda y el panel del mapa usan `8px 8px 0`.
- [ ] **Paso 5.** Commit: `docs(design): cartel home rules for manito, sun button and nav`.

### Task 6: Verificación

- [ ] **Paso 1.** Correr `npm run typecheck && npm run lint && npm test && npm run build`. Todo debe pasar.
- [ ] **Paso 2.** Capturas con Chrome por el protocolo de DevTools, con un script en el scratchpad y no en el repo. Rutas: `http://localhost:3002/es` y `/es/para-organizaciones`.
  - Escritorio: `Emulation.setDeviceMetricsOverride` 1440×900.
  - Teléfono: 390×844 con `mobile: true`.
  - Cada una en claro y en oscuro, con `Emulation.setEmulatedMedia` y `prefers-color-scheme`.
  - Se espera:
    - El hero como en C y las tarjetas montadas sobre el borde.
    - En teléfono, el selector visible en su propia fila y nada que se desborde a lo ancho (`document.documentElement.scrollWidth === 390`).
    - En oscuro, el índigo y la banda fijos y las secciones claras con los colores del tema.
    - En oscuro, abrir el select del hero y los del mapa: el texto y la lista de opciones se leen (tinta sobre blanco).
- [ ] **Paso 3.** Recorrido con Tab en escritorio: el selector, el CTA, el select y el botón del hero, las tarjetas, los selects, las píldoras y el botón del mapa, la tarjeta de convocatoria, la banda y el pie. Cada uno muestra anillo, sol sobre índigo.
- [ ] **Paso 4.** Con `prefers-reduced-motion: reduce` no hay entrada animada, ni gestos de Manito, ni transición de pines.
- [ ] **Paso 5.** Sin clave de mapa o con el backend caído (`LOCATION_API_KEY` vacío en un `npm run build && npm start` aparte, o revisando el código frente al Review Focus 1): el panel del mapa queda en gris con pines o vacío, y no hay error.
- [ ] **Paso 6.** Usar `superpowers:verification-before-completion` antes de declarar listo y mostrar las capturas al usuario. Los PR previews están apagados: el usuario revisa en local y en el preview después del merge.
