# Una Mano — Rediseño visual (Noche andina, Outfit + Work Sans, Manito) · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La app se ve moderna, fresca y propia:

- paleta Noche andina (índigo + sol);
- títulos en Outfit y texto en Work Sans;
- piezas tipo sticker;
- Manito acompaña los estados vacíos, la 404 y las confirmaciones.

No cambian datos, rutas ni permisos.

**Spec:** [`DESIGN.md`](../../../DESIGN.md) (decidido 2026-12-10). Tablero con referentes y decisiones: https://claude.ai/artifact/63DVSqS7m9TJTCEsg9DSNg

**Architecture:** Solo capa visual.

- **Tokens:** en `src/app/globals.css` (`@theme inline`), con valores claro y oscuro.
- **Fuentes:** con `next/font/google` en `src/app/[locale]/layout.tsx`.
- **Manito:** un componente de servidor con SVG en línea. Su animación es CSS en `globals.css`: no lleva JS ni dependencias nuevas.

**Tech Stack:** Next.js 16.5, Tailwind 4, next-intl, Vitest. Sin dependencias nuevas.

**Fuera de alcance** (necesita datos que no existen; spec aparte si se quiere):

- Etiquetas de condiciones ("Apto para familias", "Incluye refrigerio").
- La línea "para quién" de la tarjeta.
- "Todo el país" como radio.
- "Guardar búsqueda".
- Paginación "1–20 de N".

**Revisión:** los PR previews de Amplify están apagados. Revisar en local (`npm run dev`) y en el preview después del merge.

---

## Task 1: Tokens y fuentes

**Files:**

- Modify: `src/app/globals.css` (bloques `:root`, `@theme inline`, `prefers-color-scheme: dark`, `.btn-*`)
- Modify: `src/app/[locale]/layout.tsx` (imports de `next/font/google`)

- [ ] **Paso 1.** En `:root` y en el bloque oscuro, definir los valores de `DESIGN.md › Color`:
  - `--background` y `--foreground` pasan a `paper` e `ink`.
  - Variables nuevas: `--card`, `--muted`, `--soft` y `--link`.
- [ ] **Paso 2.** En `@theme inline`:
  - Agregar `--color-indigo: #1e2a78`, `--color-link: var(--link)`, `--color-danger: var(--danger)`, `--color-card: var(--card)`, `--color-muted: var(--muted)` y `--color-soft: var(--soft)`.
  - Dejar `--color-sun`.
  - Cambiar `--color-ink` a `#141833`.
  - Quitar `--color-flag`, una vez completado el Task 2.
- [ ] **Paso 3.** En `layout.tsx`:
  - Reemplazar `Familjen_Grotesk` por `Outfit({ variable: '--font-display', subsets: ['latin'] })` (fuente variable).
  - Reemplazar `Atkinson_Hyperlegible` por `Work_Sans({ variable: '--font-body', subsets: ['latin'] })` (fuente variable).
  - Las variables no cambian de nombre.
- [ ] **Paso 4.** En `globals.css`, agregar a los `h1, h2, h3` `letter-spacing: -0.02em`, `line-height: 1.05` y `text-wrap: balance`.
- [ ] **Paso 5.** Verificar con `npm run typecheck && npm run lint && npm test`.
- [ ] **Paso 6.** Commit: `feat(design): noche andina tokens and outfit + work sans`.

## Task 2: Migrar usos de `flag` y botones

`flag` hoy significa cuatro cosas. Cada una pasa a su token (conteos de `grep` al 2026-12-10):

| Hoy                          | Archivos | Pasa a                                      |
| ---------------------------- | -------- | ------------------------------------------- |
| `outline-flag` (foco)        | 22 usos  | `outline-link`                              |
| `text-flag` en `role="alert"` y errores de campo | 11 | `text-danger`                  |
| `text-flag` en el punto del wordmark (`site-header.tsx:73`, `page.tsx:369`) | 2 | `text-indigo dark:text-sun` |
| `bg-flag` (insignia "Convocatoria pública", favorito marcado) | 8 | `bg-danger`        |
| `border-flag` (tarjeta seleccionada en `result-card.tsx`) | 1 | sombra sticker (Task 3) |
| `bg-ink text-sun` (botón primario en formularios) | ~10 archivos | clase `btn btn-primary` |

**Files:** los que lista `grep -rnE "(bg|text|border|outline)-flag|bg-ink" src`.

- [ ] **Paso 1.** Reescribir `.btn-primary` en `globals.css`:
  - Fondo `var(--color-indigo)`, texto blanco y borde 2 px `ink`.
  - Radio 9999 px y alto 44 px.
- [ ] **Paso 2.** Reescribir `.btn-secondary`: fondo `card`, borde 2 px `ink` y texto `ink`. Mantener los estados hover y active, y el bloque `prefers-reduced-motion` que ya existe.
- [ ] **Paso 3.** Reemplazar según la tabla. Los botones `bg-ink text-sun` pasan a `btn btn-primary`; se conservan `disabled:` y `aria-busy`.
- [ ] **Paso 4.** Quitar `--color-flag` de `@theme`.
- [ ] **Paso 5.** Verificar:
  - `grep -rnE "-flag\b" src` no devuelve nada.
  - `npm run typecheck && npm run lint && npm test` pasan.
- [ ] **Paso 6.** Verificar a mano: con Tab, el foco se ve en el encabezado, los filtros, el formulario de oportunidad y el login, en claro y en oscuro.
- [ ] **Paso 7.** Commit: `refactor(design): replace flag token with link, danger and btn-primary`.

## Task 3: Tarjeta de resultado y encabezado de búsqueda

**Files:**

- Modify: `src/features/search/result-card.tsx`
- Modify: `src/features/search/search-view.tsx`
- Modify: `src/features/search/filters-form.tsx`
- Modify: `messages/es.json` y `messages/en.json` (claves nuevas en `search`)

- [ ] **Paso 1.** Tarjeta, según `DESIGN.md › Componentes`:
  - Franja superior con la causa (tinte de `CAUSE_COLORS[result.cause]` al 12 % con `color-mix`) y la distancia.
  - Título en Outfit 22.
  - Organización y fecha en `text-muted`.
  - Radio de 20 px y borde suave.
  - Seleccionada: borde 2 px `ink` y `shadow-[5px_5px_0_var(--color-ink)]`, en lugar de `border-flag`.
  - Insignias en píldora.
  - Quitar `uppercase tracking-wide`.
- [ ] **Paso 2.** Agregar a `search` la clave `question` en es y en (`"¿Qué quieres hacer este fin de semana?"` / `"What do you want to do this weekend?"`). El conteo ya existe (`results`, con plural) y se reusa.
- [ ] **Paso 3.** Encabezado: la pregunta como `h1` y el conteo sobre la lista. Las causas pasan a pestañas en píldora con scroll horizontal, usando el mismo parámetro `cause` que ya parsea `filters.ts`. Las píldoras reemplazan el select de causa de `filters-form.tsx`, para no tener dos controles del mismo filtro.
- [ ] **Paso 4.** Verificar:
  - Los tests de `filters.test.ts` y `search-opportunities.test.ts` siguen pasando sin cambios.
  - En local, `/es/buscar` a 375 px, 768 px y 1280 px no tiene scroll horizontal de página.
- [ ] **Paso 5.** Commit: `feat(search): sticker result card and question header`.

## Task 4: Componente Manito

**Files:**

- Create: `src/components/manito.tsx`
- Create: `src/components/manito.test.ts`
- Modify: `src/app/globals.css` (bloque `@layer components`, animaciones `m-*`)

- [ ] **Paso 1 (test primero).** Escribir `manito.test.ts` (con `renderToStaticMarkup`; Vitest solo incluye `*.test.ts`). Por cada pose (`saluda`, `senala`, `celebra`), el render:
  - devuelve un `<svg>` con `aria-hidden="true"`;
  - lleva la clase `m-<pose>`.
  - Correr `npm test`: debe fallar.
- [ ] **Paso 2.** Escribir `manito.tsx`:
  - `export function Manito({ pose, className }: { pose: 'saluda' | 'senala' | 'celebra'; className?: string })`.
  - Geometría tomada del tablero: dedos detrás de la palma, cara, mejillas y pulsera.
  - Colores con `var(--color-sun)`, `var(--color-ink)` y `var(--color-link)`.
  - Sin `'use client'`.
- [ ] **Paso 3.** Animaciones en CSS:
  - `breathe` (3.2 s) y `blink` (4.6 s) en bucle.
  - Un gesto por pose al montar: `wave` 1.6 s, `tap` 1.4 s, `jump` 1.2 s con estrellas `pop`.
  - Todo dentro de `@media (prefers-reduced-motion: no-preference)`, para que con movimiento reducido quede quieta.
  - Solo `transform` y `opacity`.
- [ ] **Paso 4.** Correr `npm test`: debe pasar. Correr también `npm run typecheck && npm run lint`.
- [ ] **Paso 5.** Commit: `feat(brand): manito mascot component`.

## Task 5: Manito en pantallas

Una sola Manito por pantalla. El texto sigue en HTML al lado.

**Files:**

- Modify: `src/features/search/search-view.tsx` (estado vacío, `saluda`)
- Modify: `src/features/favorites/favorites-list.tsx` (vacío, `saluda`)
- Modify: `src/features/applications/my-applications.tsx` (vacío, `senala`, con enlace a `/buscar`)
- Modify: `src/features/applications/apply-button.tsx` (postulación enviada, `celebra`): no había confirmación, así que se agrega un aviso `role="status"` con la clave nueva `apply.sent` en es y en
- Modify: `src/app/[locale]/voluntariados/[id]/not-found.tsx` (`saluda`)

- [ ] **Paso 1.** Agregar `<Manito pose=… className="mx-auto w-40" />` en cada lugar, sobre el mensaje que ya existe. No cambia el texto.
- [ ] **Paso 2.** Verificar en local:
  - Cada estado se ve y anima una vez.
  - Con "reducir movimiento" activado en el sistema, Manito queda quieta.
  - VoiceOver no la lee.
- [ ] **Paso 3.** Commit: `feat(brand): manito in empty states, 404 and confirmation`.

## Task 6: Landing, encabezado y wordmark

**Files:**

- Modify: `src/app/[locale]/page.tsx`
- Modify: `src/components/site-header.tsx`
- Modify: `src/components/site-footer.tsx`
- Modify: `src/features/landing/app-mock.tsx`

- [ ] **Paso 1.** Hero de la landing:
  - Banda `bg-indigo text-white` a todo el ancho y título en Outfit.
  - CTA primario en `sun` con texto `ink`, que es el único botón amarillo del sitio.
  - Manito `saluda` como imagen del hero.
  - Mantener la estructura de secciones y las alturas de `.landing` en `globals.css`.
- [ ] **Paso 2.** Wordmark "Una Mano." con el punto en `text-indigo dark:text-sun` en el encabezado y en el pie.
- [ ] **Paso 3.** `app-mock.tsx`: cambiar los colores fijos por los tokens nuevos, para que la maqueta coincida con la app real.
- [ ] **Paso 4.** Verificar:
  - Lighthouse de accesibilidad ≥ 95 en `/es` y `/es/buscar`, en claro.
  - Sin scroll horizontal a 375 px.
  - `npm run build` pasa.
- [ ] **Paso 5.** Commit: `feat(landing): noche andina hero with manito`.

## Task 7: Cierre

- [ ] **Paso 1.** Capturas en claro, oscuro y teléfono de landing, búsqueda, ficha, favoritos vacío y 404. Reemplazar `docs/evidencias/03-busqueda-mapa.png` y `04-landing.png`.
- [ ] **Paso 2.** Revisar que `DESIGN.md` coincida con lo construido. Si algo cambió durante la implementación, actualizar `DESIGN.md`, no el código.
- [ ] **Paso 3.** Correr `npm run typecheck && npm run lint && npm test && npm run build`.
- [ ] **Paso 4.** Abrir el PR; revisar en el preview después del merge.

## Riesgos

- **Work Sans reemplaza a Atkinson Hyperlegible**, que se había elegido por legibilidad. Hay que probar el texto de 14 px en un teléfono de gama baja antes del merge.
- **El cambio de `flag` toca formularios con validación.** Solo cambian clases; no se toca la lógica ni `aria-describedby`.
- **Manito es un boceto.** La versión final de ilustrador reemplaza el SVG sin cambiar la API del componente.
