# Una Mano: páginas interiores en Cartel · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Todas las páginas fuera de la home usan el estilo Cartel elegido en el canvas: navbar y pie índigo, una banda índigo con titular grande y el contenido montado encima en stickers.

**Architecture:**

- Un componente sin estado, `PageShell` (`src/components/page-shell.tsx`), dibuja la banda y el área de contenido superpuesta. No importa nada de servidor, así que sirve también en componentes de cliente.
- Cada página cambia solo su marcado. La lógica, los datos y las acciones no se tocan.
- La navbar y el pie interiores se rehacen en `site-header.tsx` y `site-footer.tsx`, con dos helpers puros probados.

**Tech Stack:** Next.js 16.5, React 19.3, next-intl, Tailwind 4 y Vitest. Sin dependencias nuevas.

**Spec:** [`docs/superpowers/specs/2026-12-11-una-mano-paginas-interiores-design.md`](../specs/2026-12-11-una-mano-paginas-interiores-design.md). Visual: fila "Elegido" de https://claude.ai/artifact/9BeS4mzLiSPdZk53oqutqj

## Global Constraints

- **Rama:** `feat/home-cartel`, la misma de la home, sin mergear todavía, porque este trabajo usa su `isLanding`. Nunca se commitea en `main`.
- **Commits:** asunto en minúsculas, terminando con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Checks antes de cada commit:** `npm run typecheck && npm run lint && npm test`. Al final también `npm run build`.
- **Lint:** nada de números en template literals sin `String()`, y hay que respetar `noUncheckedIndexedAccess`. Vitest solo corre `*.test.ts`.
- **Textos:** todo texto nuevo va en `messages/es.json` y `messages/en.json` con las mismas claves (lo verifica `messages.test.ts`).
- **Colores:**
  - Índigo `#1e2a78`, sol `#ffd21f`, tinta `#141833`.
  - En `globals.css` se usan las variables de `:root` (`--foreground`, `--card`, `--muted`, `--soft`), nunca las de `@theme inline`.
  - Insignia "Convocatoria pública": `bg-danger text-white dark:text-ink`. "Ejemplo": `bg-sun text-ink`.
- **Foco:** todo lo que va sobre índigo está dentro de un elemento `bg-indigo`, para heredar el anillo sol de `.bg-indigo :focus-visible`. Los inputs en blanco llevan su propio anillo `outline-link`.
- **Titulares:** el `h1` de cada página va en Outfit 800, con `font-size: clamp(40px, 6vw, 72px)` y `line-height: 1`, salvo donde el plan diga otro tamaño. Hay un solo `h1` por página.
- **Prohibido perder funciones:** cancelar postulación, aprobar o rechazar, cambiar estado, reenviar la organización, Guardar, Compartir, el aviso de datos de ejemplo, los mensajes de error y los estados vacíos con Manito.
- **Verificación visual:** en `http://localhost:3002`, sin correr `seed:local`. Las capturas se toman por el protocolo de Chrome, con el script del scratchpad de la sesión anterior o uno igual.

## Review Focus

1. **Sin sesión:** la navbar muestra solo Buscar, idioma e Ingresar, sin iniciales ni enlaces de usuario. Lo cubre la captura de `/es/buscar` sin sesión en el Task 9.
2. **Nombre vacío o solo correo:** las iniciales salen del correo y nunca quedan vacías. Lo cubre la prueba `initials` del Task 1.
3. **Teléfono a 390 px:** la tabla de postulaciones, la banda con acciones y el menú lateral del panel no desbordan la página; la tabla desborda solo dentro de su caja. Lo cubre la medición de `scrollWidth` del Task 9.
4. **Organización sin registrar o rechazada:** el panel muestra el aviso y el botón de registro, o el formulario de reenvío, dentro del nuevo armazón. Lo cubre la revisión del Task 7.
5. **Ficha de ejemplo o de convocatoria pública:** sin botón Postularme, con el aviso de ejemplo y con el enlace a la fuente. Lo cubre la revisión del Task 4 sobre una fila "Ejemplo" y otra "Convocatoria pública".

---

### Task 1: Navbar y pie interiores

**Files:**

- Create: `src/components/nav-helpers.ts`, `src/components/nav-helpers.test.ts`
- Modify: `src/components/site-header.tsx`, `src/components/site-footer.tsx`

**Interfaces:**

- Produces:
  - `export function initials(nameOrEmail: string): string`
  - `export function isActive(pathname: string, href: string): boolean`

- [ ] **Paso 1.** Pruebas en `nav-helpers.test.ts`:

```ts
test('initials: two words, one word, an email, blanks', () => {
  expect(initials('Arge Niño')).toBe('AN')
  expect(initials('maría josé pérez')).toBe('MJ')
  expect(initials('maria')).toBe('M')
  expect(initials('arge@correo.co')).toBe('A')
  expect(initials('  ')).toBe('?')
})

test('isActive: the page and its children, not its siblings', () => {
  expect(isActive('/organizacion', '/organizacion')).toBe(true)
  expect(isActive('/organizacion/oportunidades/nueva', '/organizacion')).toBe(true)
  expect(isActive('/organizacion-x', '/organizacion')).toBe(false)
  expect(isActive('/buscar', '/favoritos')).toBe(false)
})
```

- [ ] **Paso 2.** Correr `npx vitest run src/components/nav-helpers.test.ts`. Debe fallar porque el módulo no existe.
- [ ] **Paso 3.** Implementar las dos funciones:
  - `initials`: toma la parte antes de `@`, la parte en palabras y devuelve la primera letra en mayúscula de las dos primeras; si no hay ninguna, `'?'`.
  - `isActive`: `pathname === href || pathname.startsWith(href + '/')`.
- [ ] **Paso 4.** Correr la prueba otra vez. Debe pasar.
- [ ] **Paso 5.** En `site-header.tsx`, solo la rama interior (`!onLanding`). La home no cambia.
  - El `<header>` pasa a `nav bg-indigo text-white`, sin borde.
  - **Enlaces en escritorio** (`lg:flex`), en este orden:
    - "Buscar" → `/buscar` (clave nueva `header.search`: "Buscar" / "Search").
    - Con sesión, `userLinks`: Favoritos, Mis postulaciones, Mi organización o Registrar organización.
  - **Estilo de los enlaces:** sin `underline` fijo, 15 px, 500. El activo lleva `aria-current="page"` y `underline underline-offset-[6px] decoration-2`, calculado con `isActive(pathname, href)`.
  - **Después de los enlaces:** un separador de 1 px `bg-white/35`, luego `LocaleSwitcher`.
  - **Con sesión:**
    - Un `span` con las iniciales en un círculo de 32 px (`bg-sun text-ink border-2 border-ink`, 13 px, 700) y el nombre truncado (`max-w-40`).
    - Luego "Salir".
  - **Sin sesión:** "Ingresar".
  - **Teléfono:** el menú `<details>` se queda con los mismos enlaces más Buscar. Su panel sigue con `bg-background text-foreground`.
- [ ] **Paso 6.** En `site-footer.tsx`, cuando no es la home:
  - Un `<footer className="bg-indigo text-white">` con `.wrap` en `flex flex-wrap items-center gap-6 py-8 text-[15px]`.
  - Dentro, "Una Mano." en Outfit 800 de 28 px con el punto `text-sun`, un espaciador `flex-1` y enlaces a `/buscar` (`landing.primary`), `/privacidad` (`footer.privacy`) y `/creditos` (`landing.credits`).
  - Al final, `BRAND · año` con `opacity-80`.
- [ ] **Paso 7.** Correr los checks y mirar `/es/buscar` con y sin sesión: la navbar debe verse como la del canvas.
- [ ] **Paso 8.** Commit: `feat(header): indigo interior nav and footer`.

### Task 2: `PageShell`, `.sticker` y páginas de texto

**Files:**

- Create: `src/components/page-shell.tsx`
- Modify: `src/app/globals.css`, `src/app/[locale]/privacidad/page.tsx`, `src/app/[locale]/creditos/page.tsx`, `src/app/[locale]/voluntariados/[id]/not-found.tsx`

**Interfaces:**

- Produces:
  - La firma:

    ```ts
    export function PageShell(props: {
      title: ReactNode
      back?: { href: string; label: string }
      eyebrow?: ReactNode
      actions?: ReactNode
      band?: ReactNode
      narrow?: boolean
      big?: boolean
      children: ReactNode
    }): JSX.Element
    ```

  - La clase CSS `.sticker`.

- [ ] **Paso 1.** En `globals.css`, dentro de `@layer components`, crear `.sticker`:
  - `background: var(--card); color: var(--foreground); border: 2px solid var(--foreground); border-radius: 24px; box-shadow: 3px 3px 0 var(--foreground);`
  - Desde 768 px, la sombra pasa a `6px 6px 0 var(--foreground)`.
- [ ] **Paso 2.** Crear `PageShell`. Es un componente sin `'use client'` ni imports de servidor, y usa `Link` de `@/i18n/navigation`. Devuelve un fragmento con dos partes.
  - **La banda**, `<section className="bg-indigo text-white pt-10 pb-[112px]">`, con un contenedor `.wrap` (o `max-w-[816px] mx-auto px-6` si es `narrow`) en `flex flex-col gap-4`. Contiene, en orden:
    - `back`: un `Link` blanco, 600, 15 px, con `← {label}`.
    - Una fila `flex flex-wrap items-end justify-between gap-5`, con `eyebrow` y el `h1` (estilo de las Global Constraints; con `big`, `clamp(48px, 8vw, 104px)` y `leading-[0.95]`) a la izquierda y `actions` a la derecha.
    - `band`.
  - **El contenido**, `<main className="relative z-[1] -mt-[72px] pb-16">` con el mismo contenedor y `children` dentro.
- [ ] **Paso 3.** `privacidad/page.tsx`:
  - `PageShell` con `narrow`, `big`, `title={t('title')}` y la fecha como `band` (`<p className="text-lg text-white/85">`).
  - Dentro va un `<article className="sticker flex flex-col gap-5 p-6 text-[17px] leading-[1.7] md:px-12 md:py-10">`.
  - El intro va a 20 px. Cada sección en un `div` con `border-t-2 border-foreground pt-5`, `h2` de 24 px en 800 y el párrafo con `t.rich` como hoy.
- [ ] **Paso 4.** `creditos/page.tsx`: el mismo patrón, con su lista dentro del sticker.
- [ ] **Paso 5.** `voluntariados/[id]/not-found.tsx`:
  - `PageShell` con `title={t('notFoundTitle')}` y `back` a `/buscar`.
  - Dentro, un sticker con la Manito y el texto que ya tiene.
- [ ] **Paso 6.** Correr los checks y abrir `/es/privacidad`, `/es/creditos` y una ficha inexistente. Debe verse la banda con el titular y el sticker montado.
- [ ] **Paso 7.** Commit: `feat(ui): page shell and text pages in cartel`.

### Task 3: Buscar

**Files:** Modify: `src/app/[locale]/buscar/page.tsx`, `src/features/search/search-view.tsx`, `src/features/search/filters-form.tsx` (solo clases)

**Interfaces:**

- Consumes: `PageShell` (Task 2).
- Produces: `SearchView({ renderMap, title, notice }: { renderMap?: …; title: ReactNode; notice: ReactNode })`. `SearchWithMap` los pasa.

- [ ] **Paso 1.** `buscar/page.tsx` pasa `title={t('question')}` y `notice={th('sampleNotice')}` a `SearchWithMap` (y este a `SearchView`). Quita su `<main>` y su `<header>`, y deja el `Suspense`.
- [ ] **Paso 2.** `SearchView` devuelve un `PageShell` con `title` y con `band` que contiene, en orden:
  - El aviso de datos de ejemplo, en `text-sm text-white/85`.
  - La fila del botón "Cerca de mí" (`btn btn-sun`) y el mensaje de ubicación.
  - Las píldoras de causa, con el estilo de las píldoras del mapa de la home: `bg-white/10 border-white/20 text-white` y la activa `bg-white text-ink`, con el punto de color de cada causa y aro blanco. "Todas" va sin punto.
  - `FiltersForm` dentro de `<div className="rounded-[28px] bg-card p-2 text-foreground [color-scheme:light] dark:[color-scheme:dark]">`.
- [ ] **Paso 3.** `children` de `PageShell`: la grilla actual de resultados y mapa, igual que hoy.
  - El conteo (`results-heading`) va en blanco encima de la primera tarjeta, porque queda sobre la banda.
  - El mapa lleva `border-2 border-ink rounded-[28px] shadow-[8px_8px_0_#ffd21f] overflow-hidden`.
- [ ] **Paso 4.** En `filters-form.tsx`, solo clases: etiquetas de 13 px, 600, `text-muted` y controles sin borde propio dentro de la píldora, en `flex flex-wrap gap-1`. Hay que mantener cada `label` y su control.
- [ ] **Paso 5.** Correr los checks. En `/es/buscar` deben verse los filtros y las causas, el botón "Cerca de mí", la vista de mapa en teléfono y el estado vacío con Manito.
- [ ] **Paso 6.** Commit: `feat(search): cartel band with filters`.

### Task 4: Ficha de voluntariado

**Files:** Modify: `src/app/[locale]/voluntariados/[id]/page.tsx`

**Interfaces:** Consumes: `PageShell`, `.sticker`.

- [ ] **Paso 1.** Cambiar el `<main>` por `PageShell`:
  - `back={{ href: '/buscar', label: t('back') }}` y `title={opp.title}`.
  - `eyebrow`: la causa en píldora translúcida con su punto de color, y las insignias Ejemplo o Convocatoria pública.
  - `band`: la línea "Organización · ✓ Verificada" (el sello en `text-sun`).
- [ ] **Paso 2.** `children` en `flex flex-wrap items-start gap-6`, con dos columnas.
  - **Columna principal** (`flex-[1_1_560px] min-w-0 flex flex-col gap-6`):
    - Un sticker con la descripción.
    - Un sticker "Cuándo" con el contenido de hoy: texto de recurrencia, duración, lista o `ApplySessions` y aviso de ejemplo. Cada fecha va en una fila con `border-t-2 border-foreground`.
    - Una fila con dos tarjetas `rounded-3xl border-2 border-foreground bg-card p-6`: Requisitos, e Incluye en píldoras `bg-soft`.
    - Contacto, si existe, en otra tarjeta igual.
  - **Columna lateral** (`flex-[1_1_340px] min-w-0`), una tarjeta con borde 2 px y radio 24:
    - Arriba, el mapa estático actual, o el texto remoto.
    - Debajo, "Dónde" y el lugar.
    - El enlace a la fuente, si existe, como `btn btn-sun` a lo ancho.
    - `OpportunityFavorite` y `ShareButton` en una fila.
- [ ] **Paso 3.** Correr los checks y abrir una ficha real (con `ApplySessions`), una de ejemplo y una convocatoria pública. Debe verse todo lo que se ve hoy.
- [ ] **Paso 4.** Commit: `feat(opportunity): cartel detail page`.

### Task 5: Ingresar y crear cuenta

**Files:** Modify: `src/app/[locale]/(auth)/ingresar/page.tsx`, `src/app/[locale]/(auth)/registro/page.tsx`, `src/features/auth/auth-form.tsx`, `messages/*.json`

- [ ] **Paso 1.** Mensajes en `auth.signIn` y `auth.signUp`:
  - `signIn.hero`: "Hola de nuevo." / "Welcome back."
  - `signIn.lead`: "Ingresa para guardar favoritos, postularte a una fecha y recibir el recordatorio por correo." / "Sign in to save favourites, apply for a date and get the reminder by email."
  - `signUp.hero`: "Te damos la bienvenida." / "Welcome."
  - `signUp.lead`: "Crea tu cuenta para guardar favoritos y postularte. Para buscar no la necesitas." / "Create your account to save favourites and apply. You don't need one to search."
- [ ] **Paso 2.** Las dos páginas:
  - Un `<main className="bg-indigo text-white flex-1">` con `.wrap` en `flex flex-wrap items-center gap-12 py-14`.
  - A la izquierda (`flex-[1_1_480px]`): `<Manito pose="saluda" className="w-28 md:w-40" />`, un `h1` con `hero` en `clamp(48px, 7vw, 96px)` y `leading-[0.95]`, y el `lead` en 20 px, `text-white/85`.
  - A la derecha, `<AuthForm mode=… />`.
- [ ] **Paso 3.** En `auth-form.tsx`:
  - El contenedor pasa a `max-w-[480px] flex-[1_1_420px] rounded-[28px] border-2 border-ink bg-card p-8 text-foreground shadow-[8px_8px_0_#ffd21f]`.
  - Su `h1` pasa a `h2` de 32 px en 800.
  - El submit pasa a `btn btn-sun`.
  - Los inputs pasan al estilo de `DESIGN.md`: 48 px, borde 2 px `foreground`, radio 12.
- [ ] **Paso 4.** Correr los checks. En `/es/ingresar` y `/es/registro` deben salir los errores, el botón de Google y el aviso de consentimiento.
- [ ] **Paso 5.** Commit: `feat(auth): cartel sign in and sign up`.

### Task 6: Mis postulaciones y Favoritos

**Files:**

- Create: `src/components/mine-tabs.tsx`
- Modify: `src/app/[locale]/mis-postulaciones/page.tsx`, `src/app/[locale]/favoritos/page.tsx`, `src/features/applications/my-applications.tsx`

**Interfaces:** Produces: `MineTabs({ current }: { current: 'applications' | 'favorites' })`.

- [ ] **Paso 1.** `MineTabs` es un `<nav aria-label>` en píldora `bg-white/10 border border-white/20 p-1`, con dos `Link`: `applications.mineTitle` → `/mis-postulaciones` y `favorites.title` → `/favoritos`. El activo lleva `aria-current="page"` y `bg-white text-ink`. Agregar la clave `applications.mineNav`: "Mis cosas" / "My things".
- [ ] **Paso 2.** Ambas páginas usan `PageShell` con `narrow`, su `h1` de siempre y `actions={<MineTabs current=… />}`.
- [ ] **Paso 3.** En `my-applications.tsx`, cada `li` es `flex flex-wrap items-center gap-4 rounded-[20px] border-2 border-foreground bg-card px-5 py-4`, y el primero además lleva `shadow-[5px_5px_0_var(--foreground)]`.
  - Columna de la fecha (`flex-[0_0_140px]`): `r.when` en Outfit 700.
  - Columna central: el enlace al título y la organización en `text-muted`.
  - A la derecha, el estado en píldora (aprobada `bg-[#1b7f3b] text-white`, pendiente `bg-sun text-ink`, el resto `bg-soft`) y el botón Cancelar (`btn btn-secondary h-10`).
  - El estado vacío con Manito va dentro de un sticker.
- [ ] **Paso 4.** `favoritos/page.tsx`: `FavoritesList` va dentro del `PageShell` sin cambios.
- [ ] **Paso 5.** Correr los checks. Revisar en `/es/mis-postulaciones` que cancelar siga funcionando, y en `/es/favoritos` el estado vacío.
- [ ] **Paso 6.** Commit: `feat(mine): cartel applications and favorites with tabs`.

### Task 7: Mi organización y admin

**Files:** Modify: `src/app/[locale]/organizacion/page.tsx`, `src/features/applications/org-applications.tsx`, `src/app/[locale]/admin/page.tsx`, `src/features/admin/review-card.tsx` (solo clases)

**Interfaces:** Consumes: `PageShell` y `.sticker`.

- [ ] **Paso 1.** Organización sin registrar: `PageShell` con `title={t('panelTitle')}` y un sticker con `t('none')` y el `btn btn-primary` de registro.
- [ ] **Paso 2.** Con organización:
  - `PageShell` con `title={org.name}`.
  - `eyebrow`: una píldora con el estado. Verificada `bg-sun text-ink`, pendiente `bg-white/15`, rechazada `bg-danger text-white`, con el texto `{status} — {statusHelp}`.
  - `actions`: `btn btn-sun` "+ {to('newTitle')}" → `/organizacion/oportunidades/nueva`.
- [ ] **Paso 3.** `children`: un sticker `p-6 flex flex-wrap gap-8 items-start` con dos partes.
  - **Menú lateral** (`flex-[0_1_220px]`): `<nav aria-label={t('panelTitle')}>` con enlaces en píldora a `#postulaciones` (`ta('title')`), `#oportunidades` (`to('listTitle')`) y `#estado` (`t('statusTitle')`). El primero va en `bg-indigo text-white`, los demás en tinta. Bajo `md` el menú es una fila con scroll.
  - **Contenido** (`flex-[999_1_560px] min-w-0 flex flex-col gap-10`), con las secciones de hoy en este orden y cada una con su `id`:
    - `postulaciones`: `OrgApplications`.
    - `oportunidades`: los grupos por estado. Cada oportunidad es una fila `border-t-2 border-foreground` con el título, la próxima fecha y `StatusButtons`.
    - `estado`: el estado, el motivo y, si fue rechazada, el formulario de reenvío.
- [ ] **Paso 4.** En `org-applications.tsx`, una tabla dentro de `<div className="overflow-x-auto rounded-[20px] border-2 border-foreground">`:
  - Cabecera `bg-soft`: Persona, Oportunidad y fecha, Mensaje, y una cuarta columna sin texto visible (`sr-only` "Decisión").
  - Filas con `border-t border-foreground/15`. La persona lleva nombre y correo, y luego oportunidad y fecha, y el mensaje.
  - Las acciones de hoy (Aprobar `btn btn-primary h-10`, Rechazar `btn btn-secondary h-10`), con sus errores en una fila debajo.
  - Agregar las claves `applications.person`, `applications.when`, `applications.message` y `applications.decision`, en los dos idiomas.
  - Se conservan los grupos Pendientes y Aprobadas, como dos tablas con su `h3`, y el texto vacío.
- [ ] **Paso 5.** `admin/page.tsx`: `PageShell` con `title={t('title')}`. Cada `ReviewCard` va en un `li` con `sticker p-6`. En `review-card.tsx` solo cambian las clases de los botones, a `btn btn-primary` y `btn btn-secondary`.
- [ ] **Paso 6.** Correr los checks y revisar `/es/organizacion` en los estados verificada, pendiente y sin organización. Aprobar y rechazar deben seguir funcionando.
- [ ] **Paso 7.** Commit: `feat(organization): cartel panel with side menu and table`.

### Task 8: Formularios

**Files:** Modify: `src/app/[locale]/organizacion/registro/page.tsx`, `src/app/[locale]/organizacion/oportunidades/nueva/page.tsx`, `src/app/[locale]/organizacion/oportunidades/[id]/page.tsx`, `src/features/opportunities/opportunity-form.tsx`, `src/features/organizations/organization-form.tsx` (solo clases), `messages/*.json`

- [ ] **Paso 1.** Las tres páginas usan `PageShell` con `back={{ href: '/organizacion', label: t('panelTitle') }}` y su título de hoy. En registro, la intro va como `band`, en `text-white/85`.
- [ ] **Paso 2.** Los formularios van dentro de `<div className="sticker px-6 pb-7 md:px-7">`. Cada `fieldset` de primer nivel pierde su caja y pasa a `border-t-2 border-foreground py-5` (el primero sin borde, el último con borde inferior). Cada `legend` va en Outfit 700 de 22 px. Los inputs siguen el estilo de `DESIGN.md`.
- [ ] **Paso 3.** Vista previa, solo en el formulario de oportunidad:
  - `OpportunityForm` envuelve su `<form>` en `flex flex-wrap gap-8 items-start`.
  - A la derecha va un `<aside aria-label={t('preview')}>` (`flex-[1_1_320px]`) con una etiqueta `t('previewLabel')` y una tarjeta como `ResultCard`: franja con el tinte de la causa, el nombre de la causa y el título.
  - Los datos salen de `const [preview, setPreview] = useState({ title: o?.title ?? '', cause: o?.cause })`, actualizado en `onChange` del `<form>` cuando el `name` del objetivo es `title` o `cause`.
  - Claves nuevas en `opportunityForm`: `preview` ("Vista previa" / "Preview") y `previewLabel` ("Así se verá en la búsqueda" / "How it will look in search"). Sin título, la tarjeta muestra `t('fields.title')` en `text-muted`.
- [ ] **Paso 4.** Correr los checks. Crear y editar una oportunidad y registrar una organización en local. Los errores de campo deben verse como hoy, y la vista previa cambiar al escribir.
- [ ] **Paso 5.** Commit: `feat(forms): cartel form pages with live preview`.

### Task 9: `DESIGN.md` y verificación

- [ ] **Paso 1.** En `DESIGN.md`, en Componentes:
  - **Navbar interior:** índigo, enlaces con el activo subrayado, idioma, iniciales en círculo sol y nombre.
  - **Pie interior.**
  - **`PageShell`:** banda índigo con titular de 72 px y contenido montado 72 px.
  - **`.sticker`.**
  - En la regla de `btn-sun`, agregar "Cerca de mí", "Ver la convocatoria oficial", el submit de ingresar y "+ Nueva oportunidad".
  - Commit: `docs(design): interior pages in cartel`.
- [ ] **Paso 2.** Correr `npm run typecheck && npm run lint && npm test && npm run build`. Todo debe pasar.
- [ ] **Paso 3.** Capturas a 1440×900 y 390×844 (`mobile: true`), en claro y oscuro, de cada página: `/es/buscar` (con y sin sesión), una ficha real, `/es/ingresar`, `/es/registro`, `/es/mis-postulaciones`, `/es/favoritos`, `/es/organizacion`, `/es/organizacion/oportunidades/nueva`, `/es/organizacion/registro` (con un usuario sin organización), `/es/admin` (si hay usuario admin), `/es/privacidad`, `/es/creditos` y una ficha inexistente.
  - En cada una, `document.documentElement.scrollWidth` debe ser igual al ancho.
  - Comparar con la fila "Elegido" del canvas.
- [ ] **Paso 4.** Recorrido con Tab en la navbar, la banda de Buscar y el panel. Debe verse anillo sol sobre índigo y azul sobre blanco.
- [ ] **Paso 5.** Usar `superpowers:verification-before-completion` y mostrar las capturas al usuario.
