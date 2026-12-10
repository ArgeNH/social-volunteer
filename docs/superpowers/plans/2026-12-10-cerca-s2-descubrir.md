# Cerca S2 — Descubrir (16–22 dic) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Al terminar S2, cualquiera (sin login) puede:

- buscar voluntariados cerca de un punto, con radio en km y filtros por lugar, causa, fechas y modalidad;
- verlos en un mapa de Amazon Location y en una lista sincronizada;
- abrir una ficha completa y compartible.

Además, un usuario con sesión guarda favoritos. Al registrarse se acepta el aviso de privacidad (Ley 1581) y queda constancia. Entre los datos hay 3–5 **convocatorias distritales reales** de Bogotá, revisadas a mano por el autor antes de publicarse.

**Architecture:**

- **Búsqueda:** vive en Postgres como función SQL `security invoker` (`search_opportunities`), así respeta la RLS. Usa `earthdistance` con un índice GiST y el navegador la llama por la Data API (`client.rpc`).
- **Estado de la búsqueda:** vive en la URL (query params validados con Zod), así una búsqueda se puede compartir.
- **Mapa:** MapLibre GL JS con el estilo de Amazon Location Maps v2 y una API key restringida a los dominios de la app.
- **Ficha:** se renderiza en el servidor (SSR + `generateMetadata`) con un cliente anónimo, para que tenga previews en WhatsApp.
- **Convocatorias reales:** son datos tipados en el repo (`scripts/seed/public-calls.ts`) que el generador de semilla convierte en SQL. El importador con Bedrock sigue en S4.

**Tech Stack:**

- Ya en el proyecto (S1): Next.js 16.5, next-intl, Zod 4, Vitest, Amplify Gen 3 (Postgres + Data API).
- Nuevo en S2: `maplibre-gl` y Amazon Location Service (Maps v2, API key).

**Spec:** `docs/superpowers/specs/2026-12-09-cerca-design.md` (§5 Geo-búsqueda y Mapa, §6 Descubrir y Ficha, §7 `favorites`, §7 aviso Ley 1581, §8 headers, §11 fuente real).

## Global Constraints

- Todas las de S1 siguen vigentes (`docs/superpowers/plans/2026-12-09-cerca-s1-fundaciones.md`, Global Constraints): región us-east-2, TS estricto, Conventional Commits con co-autoría, RLS + grants + políticas en la misma migración, `(select auth.uid())`, sin `SECURITY DEFINER` ni `USING (true)` sobre datos privados, migraciones solo con `aws amplifygen3 local migration create`, y textos en `messages/{es,en}.json`.
- **Rama y despliegue:**
  - Una rama `feat/s2-descubrir` con un commit (o más) por tarea y un PR a `main` al final.
  - El merge despliega `preview` solo (GitHub conectado, rama de backend `main` de preview).
  - No usar `aws amplifygen3 deploy` sin `--branch-arn` de la rama `main`. Producción: no se toca en S2.
- Después de cada migración: `aws amplifygen3 local migration apply`, `aws amplifygen3 local db lint` limpio y regenerar tipos con `aws amplifygen3 local gen-types --output-file src/lib/backend/types.ts`.
- **Centro por defecto:** Bogotá, `lat 4.6097`, `lng -74.0817`. **Radio:** por defecto 10 km, mínimo 1 y máximo 100.
- **Modalidad:** `any` | `onsite` | `remote`.
  - `any`: incluye lo remoto sin importar la distancia, ordenado al final.
  - `onsite`: excluye lo remoto.
- **Ventana de fechas:** solo se muestran oportunidades con al menos una sesión que empieza en `[from, to]`. `from` por defecto es ahora; `to` es opcional.
- **Etiquetas en la UI:**
  - `is_sample = true` → insignia "Ejemplo".
  - `source_url` no nulo → insignia "Convocatoria pública" y enlace "Ver fuente oficial".
- **Convocatorias reales:**
  - Solo de fuentes públicas del Distrito o de la Nación (host que termina en `.gov.co`).
  - Se publican solo después de que el autor aprueba cada una (`status: 'draft'` hasta entonces).
  - El texto se resume con palabras propias y enlaza la fuente; no se copia íntegro.

## Review Focus

1. **Una oportunidad cuyas sesiones ya pasaron** no debe aparecer en la búsqueda. Prueba en Task 1.
2. **Remoto según la modalidad:**
   - Con `any` aparece aunque el radio sea 1 km.
   - Con `onsite` nunca aparece.

   Prueba en Task 1.
3. **Ciudad escrita sin tilde o en otro caso** (`bogota`, `BOGOTÁ`) encuentra `Bogotá`. Prueba en Task 1.
4. **Parámetros de URL inválidos** (`radius=abc`, `radius=5000`, `cause=foo`, `lat=999`, `mode=x`) se ignoran o se acotan a los valores por defecto. No hay error. Prueba en Task 2.
5. **Ficha con id que no es UUID, de un borrador o inexistente** → página 404, nunca 500. Prueba en Task 5 (unidad) y Task 1 (RLS del borrador).

---

### Task 0: Preparación con el autor (manual)

No es código. Requiere el "sí" del autor en los pasos marcados con ⚠️.

- [ ] **Step 1: Costo de Amazon Location.** Consultar el precio vigente de Maps v2 (tiles) en us-east-2 con la skill `aws-billing-and-cost-management` o la página de precios. Calcular el costo de la demo (unas 2 000 cargas de mapa en total, unos 30 tiles cada una) y mostrárselo al autor. Si pasa de 1 USD/mes, proponer un mapa estático hasta S5.
- [ ] **Step 2: ⚠️ API key de Location.** Con el "sí" del autor, crear con `aws-mcp` (`geo-maps` / `geo`):
  - Llamada `CreateKey` en us-east-2, con `KeyName: cerca-maps` y `NoExpiry: true`.
  - Restricciones:
    - `AllowActions: ["geo-maps:GetTile", "geo-maps:GetStaticMap"]`
    - `AllowResources: ["arn:aws:geo-maps:us-east-2::provider/default"]`
    - `AllowReferers: ["https://preview.social-volunteer.argenh.dev/*", "https://social-volunteer.argenh.dev/*", "https://*--cerca-ot22ph.amplify.app/*", "http://localhost:3002/*"]`

  La clave no es secreta (va al navegador y la protegen los referers):
  - En la nube: `aws amplifygen3 var set LOCATION_API_KEY <key> -e preview -e production`, sin `--secret`, porque el build la necesita.
  - En local: una línea `LOCATION_API_KEY=` en `.env.local`, que está ignorado.
- [ ] **Step 3: Datos del responsable para el aviso de privacidad.** Pedir al autor el nombre del responsable del tratamiento y un **correo de contacto para derechos de datos**. Se guardan en `messages/*.json` (Task 7).
- [ ] **Step 4: Evidencia.** Agregar a `docs/evidencias/README.md` una fila "Amazon Location API key (restringida por dominio)" con la fecha.

### Task 1: Búsqueda por cercanía en SQL

**Files:**
- Create: `migrations/<ts>_search_opportunities.sql` (con `local migration create --description "search opportunities by distance"`)
- Modify: `src/lib/backend/types.ts` (regenerado)
- Test: `tests/integration/search.test.ts`

**Interfaces:**
- Consumes: tablas `opportunities`, `opportunity_sessions` y `organizations`, y extensión `earthdistance` en el schema `extensions` (S1); helpers `anon()`, `newUser()` y `adminSql()` de `tests/integration/helpers.ts`.
- Produces:
  - `opportunities.source_url text` con `check (source_url is null or source_url ~ '^https://')`, sin grant de insert ni update (solo lo escribe la semilla).
  - Índice GiST `opportunities_earth_idx` sobre `extensions.ll_to_earth(lat, lng)` `where not is_remote`.
  - Función `public.search_opportunities(p_lat double precision default null, p_lng double precision default null, p_radius_km double precision default 10, p_cause public.cause default null, p_country text default null, p_region text default null, p_city text default null, p_mode text default 'any', p_from timestamptz default now(), p_to timestamptz default null, p_limit int default 100)`.
    - Devuelve `table (id uuid, title text, cause public.cause, org_name text, is_remote boolean, city text, lat double precision, lng double precision, distance_km double precision, next_session_at timestamptz, is_sample boolean, source_url text)`.
    - Es `language sql stable security invoker`, con `grant execute` a `anon` y `authenticated`.
  - Función `public.opportunity_places()` → `table (country text, region text, city text, total bigint)`. Incluye solo lo que la búsqueda puede devolver (publicado y con sesión futura) y es `security invoker`.

Reglas de `search_opportunities`:
- **Distancia:** se calcula solo si llegan `p_lat` y `p_lng`. Lo presencial se filtra con `earth_box(...) @> ll_to_earth(lat,lng)` y luego `earth_distance <= p_radius_km*1000`.
- **Remoto:** `distance_km` es null y no se filtra por distancia.
- **Lugar:** `p_country`, `p_region` y `p_city` comparan `extensions.unaccent(lower(...))` por igualdad.
- **Fechas:** `next_session_at` es el `min(starts_at)` dentro de `[p_from, p_to]`. Sin ninguna sesión en esa ventana, la oportunidad no aparece.
- **Orden:** `distance_km nulls last, next_session_at`.
- **Modalidad:** un `p_mode` fuera de `any|onsite|remote` se trata como `any`.

- [ ] **Step 1: Escribir las pruebas de integración** en `tests/integration/search.test.ts`. Se crean los datos con `adminSql`: una organización verificada, otra `pending` y las oportunidades de cada caso. Se consultan con `anon().rpc('search_opportunities', …)`.
  - `returns nearby published opportunities ordered by distance`: una a 1 km y otra a 5 km del centro, con radio 10 → en ese orden, con `distance_km` ≈ 1 y ≈ 5 (`toBeCloseTo(_, 0)`).
  - `excludes opportunities outside the radius`: una a 30 km con radio 10 → ausente.
  - `excludes drafts and opportunities of unverified organizations` → ausentes.
  - `excludes opportunities whose sessions are all in the past` (Review Focus 1).
  - `remote: included with any regardless of radius, excluded with onsite, alone with remote` (Review Focus 2).
  - `matches city ignoring accents and case` con `p_city: 'BOGOTA'` (Review Focus 3).
  - `filters by cause and by date window`.
  - `opportunity_places counts only searchable opportunities`.
- [ ] **Step 2: Correr y ver que fallan.** Comando: `pnpm test:integration -- search`. Esperado: FAIL con `PGRST202` (la función no existe).
- [ ] **Step 3: Crear y escribir la migración** con las piezas de *Produces*. Aplicarla, correr `local db lint` y regenerar los tipos.
- [ ] **Step 4: Correr de nuevo.** Comando: `pnpm test:integration`. Esperado: todas pasan, incluidas las 9 de S1.
- [ ] **Step 5: Commit** `feat(db): search opportunities by distance, place, cause and dates`.

### Task 2: Filtros en la URL

**Files:**
- Create: `src/features/search/filters.ts`
- Test: `src/features/search/filters.test.ts`

**Interfaces:**
- Consumes: `CAUSES` e `isCause` de `src/lib/causes.ts`; `Database` de `src/lib/backend/types.ts`.
- Produces:
  - `type SearchMode = 'any' | 'onsite' | 'remote'`
  - `type SearchFilters = { lat?: number; lng?: number; radiusKm: number; cause?: Cause; country?: string; region?: string; city?: string; mode: SearchMode; from?: string; to?: string }` (`from` y `to` en formato `YYYY-MM-DD`).
  - `DEFAULT_CENTER = { lat: 4.6097, lng: -74.0817 }`
  - `parseSearchParams(params: URLSearchParams): SearchFilters`
  - `toSearchParams(filters: SearchFilters): URLSearchParams`, que omite los valores por defecto.
  - `toRpcArgs(filters: SearchFilters): Database['public']['Functions']['search_opportunities']['Args']`. Convierte `from` a inicio del día y `to` a fin del día en `America/Bogota`; sin `from` no envía `p_from`.

- [ ] **Step 1: Escribir las pruebas:**
  - `parses a full query`: `lat=4.65&lng=-74.06&radius=5&cause=animals&city=Bogotá&mode=onsite&from=2026-12-20&to=2026-12-31` → objeto exacto.
  - `falls back to defaults on invalid values` (Review Focus 4):
    - `radius=abc` → 10.
    - `radius=5000` → 100 y `radius=0` → 1.
    - `cause=foo` → sin causa.
    - `lat=999` o `lng` sin `lat` → sin centro.
    - `mode=x` → `any`.
    - `from=2026-13-40` → sin `from`.
  - `round-trips through toSearchParams` para el objeto completo, y `toSearchParams(parseSearchParams(empty)).toString() === ''`.
  - `toRpcArgs maps dates to Bogotá day bounds`: `from=2026-12-20` → `p_from: '2026-12-20T05:00:00.000Z'`, y `to=2026-12-31` → `p_to: '2027-01-01T04:59:59.999Z'`.
- [ ] **Step 2: Correr y ver que fallan.** Comando: `pnpm vitest run src/features/search`. Esperado: FAIL (módulo no existe).
- [ ] **Step 3: Implementar con Zod** (`z.coerce.number()` acotado, `z.enum`, `z.iso.date()`), descartando cada campo inválido por separado: un campo malo no anula los demás.
- [ ] **Step 4: Correr de nuevo.** Esperado: PASS.
- [ ] **Step 5: Commit** `feat(search): parse and serialize search filters from the URL`.

### Task 3: Página de búsqueda (lista, filtros, "cerca de mí")

**Files:**
- Modify: `src/app/[locale]/page.tsx` (la portada pasa a ser la búsqueda)
- Create: `src/features/search/search-view.tsx`, `src/features/search/filters-form.tsx`, `src/features/search/result-card.tsx`, `src/features/search/search-opportunities.ts`
- Delete: `src/features/opportunities/opportunity-count.tsx`, si nadie más lo usa
- Modify: `messages/es.json`, `messages/en.json` (claves `search.*`)
- Test: `src/features/search/search-opportunities.test.ts`

**Interfaces:**
- Consumes: Task 2 (`parseSearchParams`, `toSearchParams`, `toRpcArgs`, `DEFAULT_CENTER`); `backend(locale)` de `src/lib/backend/browser.ts`.
- Produces:
  - `type SearchResult = Database['public']['Functions']['search_opportunities']['Returns'][number]`
  - `searchOpportunities(client: BackendClient, filters: SearchFilters): Promise<SearchResult[]>`, que lanza un error con `code` si la RPC falla.
  - `<ResultCard result={SearchResult} selected={boolean} onSelect={() => void} />`
  - `SearchView` (client) mantiene `selectedId: string | null`, que comparte con el mapa de la Task 4.

Comportamiento:
- **Filtros:** cambiarlos actualiza la URL con `router.replace` y vuelve a buscar.
- **"Cerca de mí":** pide `navigator.geolocation`.
  - Si el usuario niega el permiso o no está disponible, usa `DEFAULT_CENTER` y muestra el aviso `search.geoDenied`.
  - Sin centro en la URL, la búsqueda usa `DEFAULT_CENTER`.
- **Selector de lugar:** se llena con `opportunity_places()`.
- **Estados:**
  - cargando (esqueleto con `aria-busy`);
  - vacío (`search.empty`, con un botón para ampliar el radio a 25 km);
  - error (`search.error`, con reintento).
- **Tarjeta:**
  - título, organización, causa (`causes.*`), distancia en km con 1 decimal o "Remoto", y fecha de la próxima sesión (formato del locale);
  - insignias "Ejemplo" y "Convocatoria pública";
  - enlace a `/[locale]/voluntariados/[id]`.
- **Diseño:** desde 360 px; en móvil, conmutador Lista/Mapa. Accesible: labels en cada filtro y foco visible.

- [ ] **Step 1: Prueba de `searchOpportunities`** con un cliente falso que registra el nombre y los argumentos de `rpc`:
  - `calls search_opportunities with toRpcArgs(filters)`;
  - `throws with the error code when the rpc fails`.
- [ ] **Step 2: Correr la prueba y ver que falla. Implementar. Correrla y ver que pasa.**
- [ ] **Step 3: Construir la UI** y las claves `search.*` en ES y EN. La prueba de paridad de mensajes de S1 debe seguir pasando.
- [ ] **Step 4: Verificación en el navegador** (local, `aws amplifygen3 local run`, puerto 3002) con Playwright y Chrome del sistema:
  - la portada lista las 48 de ejemplo;
  - `?radius=1` reduce el resultado;
  - `?mode=remote` muestra solo remotas;
  - recargar conserva los filtros;
  - negar la geolocalización muestra el aviso.
- [ ] **Step 5:** `pnpm typecheck && pnpm lint && pnpm test`. Commit: `feat(search): search page with filters, near me and result list`.

### Task 4: Mapa de Amazon Location + headers de seguridad

**Files:**
- Create: `src/features/search/opportunity-map.tsx` (client, cargado con `next/dynamic` y `ssr: false`), `src/lib/security-headers.ts`
- Modify: `src/lib/env.ts` (`LOCATION_API_KEY`), `next.config.ts` (`env` y `headers()`), `src/lib/causes.ts` (`CAUSE_COLORS`), `package.json` (`maplibre-gl`)
- Test: `src/lib/security-headers.test.ts`, `src/lib/env.test.ts` (ampliado)

**Interfaces:**
- Consumes: Task 0 Step 2 (la clave), Task 3 (`SearchResult[]` y `selectedId`).
- Produces:
  - `CAUSE_COLORS: Record<Cause, string>`, con 8 colores distinguibles y contraste ≥ 3:1 sobre el mapa claro.
  - `<OpportunityMap results={SearchResult[]} center={{lat,lng}} radiusKm={number} selectedId={string|null} onSelect={(id) => void} />`
  - `securityHeaders(opts: { backendUrl: string; locationRegion: 'us-east-2' }): { key: string; value: string }[]`

Mapa:
- **Estilo:** `https://maps.geo.us-east-2.amazonaws.com/v2/styles/Standard/descriptor?key=<LOCATION_API_KEY>&color-scheme=Light`. Si el sistema está en modo oscuro, `Dark`.
- **Pines y selección:**
  - un pin por resultado presencial, del color de su causa;
  - al hacer clic en un pin se selecciona la tarjeta (scroll y resaltado), y al seleccionar una tarjeta el mapa la centra;
  - un círculo marca el radio.
- **Atribución:** la de Location visible.
- **Sin clave** (`LOCATION_API_KEY` vacía): no se rompe. Muestra el aviso `search.mapUnavailable` y la lista sigue funcionando.

Headers (en todas las rutas):

| Header | Valor |
|---|---|
| `Content-Security-Policy` | `default-src 'self'` |
| | `script-src 'self' 'unsafe-inline'` |
| | `style-src 'self' 'unsafe-inline'` |
| | `img-src 'self' data: blob: https://maps.geo.us-east-2.amazonaws.com` |
| | `connect-src 'self' <backendUrl> https://maps.geo.us-east-2.amazonaws.com` |
| | `worker-src blob:` |
| | `font-src 'self'` |
| | `frame-ancestors 'none'` |
| | `base-uri 'self'` |
| | `form-action 'self'` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` (los referers de la clave de Location dependen de esto) |

- [ ] **Step 1: Pruebas:**
  - `connect-src includes the backend URL and Location`.
  - `sets HSTS, nosniff, referrer policy and frame-ancestors none`.
  - `parsePublicEnv accepts an empty LOCATION_API_KEY`.
- [ ] **Step 2: Correr las pruebas y ver que fallan. Implementar. Correrlas y ver que pasan.**
- [ ] **Step 3: Instalar `maplibre-gl` y construir el mapa.** En desktop, lista a la izquierda y mapa a la derecha; en móvil, el conmutador de la Task 3.
- [ ] **Step 4: Verificación en Chrome (local):**
  - el mapa carga sin errores de CSP en la consola;
  - hay 48 resultados menos los remotos en pines;
  - clic en un pin → tarjeta resaltada;
  - login con email y Google siguen funcionando con la CSP (abrir `/es/ingresar` y que no haya violaciones en la consola).
- [ ] **Step 5:** `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. Commit: `feat(search): Amazon Location map synced with the list, security headers`.

### Task 5: Ficha del voluntariado (SSR, compartible)

**Files:**
- Create:
  - `src/lib/backend/public-server.ts`
  - `src/features/opportunities/get-opportunity.ts`
  - `src/app/[locale]/voluntariados/[id]/page.tsx`
  - `src/app/[locale]/voluntariados/[id]/not-found.tsx`
  - `src/features/opportunities/share-button.tsx`
- Modify: `messages/*.json` (`opportunity.*`)
- Test: `src/features/opportunities/get-opportunity.test.ts`

**Interfaces:**
- Consumes: Task 1 (`source_url`); tablas `opportunities`, `opportunity_sessions` y `organizations`.
- Produces:
  - `publicBackend(locale: Locale): BackendClient`, server-only y anónimo (sin sesión). Sirve para lecturas públicas en SSR.
  - `type OpportunityDetail`: la fila de `opportunities`, más `organization: { name; status; website }` y `sessions: { id; starts_at; ends_at; spots_total }[]`, solo las futuras y ordenadas.
  - `getOpportunity(client: BackendClient, id: string): Promise<OpportunityDetail | null>`. Devuelve null si `id` no es un UUID (sin llamar al backend) o si no hay fila, por RLS o porque no existe. Lanza un error solo si el backend falla.

La ficha muestra todo lo que §6 pide y existe en S2:
- título, organización con la insignia "Verificada", causa y descripción;
- ubicación en un mapa pequeño (o "Remoto") con la dirección;
- sesiones futuras, `recurrence_text`, duración y cupos totales;
- requisitos: edad mínima, habilidades e idiomas;
- qué incluye (`includes`), contacto, insignias y fuente oficial;
- el botón compartir: `navigator.share`, con copia del enlace como alternativa.

Las reseñas y los cupos disponibles llegan en S3/S4. No se muestra un hueco vacío para ellos.

`generateMetadata`: el título es `<título> · Cerca` y la descripción, los primeros 160 caracteres. `openGraph` lleva título, descripción y `locale`.

- [ ] **Step 1: Pruebas:**
  - `returns null without calling the backend for a non-uuid id` (Review Focus 5);
  - `returns null when no row comes back`;
  - `throws when the backend errors`;
  - `keeps only future sessions, sorted`.
- [ ] **Step 2: Correr las pruebas y ver que fallan. Implementar. Correrlas y ver que pasan.**
- [ ] **Step 3: Página, `not-found` y metadatos.** `notFound()` cuando `getOpportunity` devuelve null.
- [ ] **Step 4: Verificación:**
  - `curl -s localhost:3002/es/voluntariados/<id>` contiene el título en el HTML y `og:title`;
  - `/es/voluntariados/abc` → 404;
  - el id de un borrador → 404.
- [ ] **Step 5:** Commit `feat(opportunities): shareable server-rendered opportunity page`.

### Task 6: Favoritos

**Files:**
- Create:
  - `migrations/<ts>_favorites.sql`
  - `src/features/favorites/favorites.ts`
  - `src/features/favorites/favorite-button.tsx`
  - `src/app/[locale]/favoritos/page.tsx`
- Modify: `result-card.tsx`, la ficha (Task 5), `site-header.tsx` (enlace "Favoritos" con sesión) y `messages/*.json`
- Test: `tests/integration/favorites.test.ts`, `src/features/favorites/favorites.test.ts`

**Interfaces:**
- Consumes: `useSession` de `src/features/auth/use-session.ts`; tabla `opportunities`.
- Produces:
  - Tabla `public.favorites`:
    - columnas `(user_id text not null default auth.uid() references auth."user"(id) on delete cascade, opportunity_id uuid not null references public.opportunities(id) on delete cascade, created_at timestamptz not null default now(), primary key (user_id, opportunity_id))`;
    - RLS con select, insert y delete solo propios (`(select auth.uid()) = user_id`);
    - `grant select, insert (opportunity_id), delete` a `authenticated`, nada a `anon`.
  - `listFavoriteIds(client: BackendClient): Promise<Set<string>>`
  - `setFavorite(client: BackendClient, opportunityId: string, on: boolean): Promise<void>`. Es idempotente: marcar dos veces no falla (upsert con `ignoreDuplicates`) y desmarcar algo que no estaba tampoco.
  - `<FavoriteButton opportunityId={string} initial={boolean} />`
    - Sin sesión, enlaza a `/ingresar`.
    - Con sesión, el cambio es optimista y vuelve atrás si hay error.
    - Usa `aria-pressed`.

- [ ] **Step 1: Pruebas de integración:**
  - `a user adds and removes a favorite`;
  - `adding the same favorite twice is not an error`;
  - `another user cannot see my favorites`;
  - `anon cannot read favorites`.

  Pruebas unitarias de `setFavorite` con un cliente falso: upsert al marcar, delete al desmarcar y error con código.
- [ ] **Step 2: Correr las pruebas y ver que fallan. Crear la migración. Aplicarla, `db lint` y tipos. Implementar. Correrlas y ver que pasan.**
- [ ] **Step 3: UI.** Página `/favoritos`, que con sesión lista las tarjetas y sin sesión redirige a `/ingresar`. Estado vacío.
- [ ] **Step 4: Verificación en Chrome (local):**
  - marcar desde la tarjeta;
  - aparece en `/favoritos`;
  - recargar lo conserva;
  - desmarcar desde la ficha.
- [ ] **Step 5:** Commit `feat(favorites): save opportunities as favorites`.

### Task 7: Aviso de privacidad (Ley 1581)

**Files:**
- Create: `migrations/<ts>_profiles_privacy_acceptance.sql`, `src/app/[locale]/privacidad/page.tsx`
- Modify: `src/features/auth/auth-form.tsx`, `src/features/profile/ensure-profile.ts`, `src/components/site-header.tsx` o un pie de página con el enlace, `messages/*.json` (`privacy.*`, `auth.privacyConsent`)
- Test: `src/features/profile/ensure-profile.test.ts` (ampliado)

**Interfaces:**
- Consumes: Task 0 Step 3 (responsable y correo).
- Produces:
  - `profiles.privacy_accepted_at timestamptz`, con `grant insert (privacy_accepted_at)` a `authenticated` y sin grant de update: la constancia no se reescribe.
  - `ensureProfile(client, user, locale)` inserta `privacy_accepted_at: new Date().toISOString()` en el perfil nuevo. Un perfil existente queda igual (ya es `ignoreDuplicates`).

Consentimiento:
- En **registro**, una casilla obligatoria (`name="privacy"`, `required`): "Acepto el [aviso de privacidad](/privacidad)".
- Bajo el botón de Google, en **ambas** páginas: "Al continuar con Google aceptas el aviso de privacidad". Así, toda creación de cuenta pasa por el aviso.

Contenido de `/privacidad` (ES y EN, en `messages`):
- responsable y contacto;
- datos que se tratan: nombre, correo, idioma y favoritos; más adelante postulaciones y horas;
- finalidades: cuenta, postulaciones y avisos por correo;
- derechos del titular: conocer, actualizar, rectificar, suprimir y revocar la autorización;
- el canal y el plazo de respuesta: 10 días hábiles para consultas y 15 para reclamos;
- solo mayores de 18;
- **transferencia internacional**: los datos se alojan en AWS, región us-east-2 (EE. UU.);
- fecha de vigencia.

- [ ] **Step 1: Prueba** `ensureProfile sends privacy_accepted_at as an ISO timestamp`. Debe fallar.
- [ ] **Step 2: Migración, `db lint`, tipos e implementación. La prueba pasa. Correr `pnpm test:integration`: el test de idempotencia de S1 sigue pasando.**
- [ ] **Step 3: Página y casilla. Verificación en Chrome (local):** el registro sin marcar la casilla no envía (validación nativa) y marcándola crea la cuenta. `select privacy_accepted_at from profiles` no es null.
- [ ] **Step 4:** Commit `feat(privacy): Ley 1581 privacy notice and recorded consent at sign-up`.

### Task 8: Convocatorias distritales reales

**Files:**
- Create: `scripts/seed/public-calls.ts`, `scripts/seed/public-calls.test.ts`
- Modify: `scripts/seed/to-sql.ts`, `scripts/seed/run.ts`, `seed/bogota.sql` (regenerado), `docs/research/fuentes-datos.md`

**Interfaces:**
- Consumes: los tipos `SeedOrg`, `SeedOpp` y `SeedSession` y `toSql` de S1; `source_url` de la Task 1.
- Produces:
  - `PUBLIC_ORGS: SeedOrg[]` (entidades públicas, `status: 'verified'`, `is_sample: false`, sin dueño, con UUID fijos).
  - `PUBLIC_CALLS: (SeedOpp & { sourceUrl: string })[]`, con UUID fijos.
  - `toSql` las incluye. Antes de insertarlas borra por esos UUID, para que volver a cargar no duplique.

- [ ] **Step 1: Investigar.** Con el agente `web-fetch`, leer las convocatorias vigentes. Puntos de partida:
  - SDA Voluntariado Ambiental;
  - DADEP voluntariado por el espacio público;
  - SCRD "Yo soy Cultura Ciudadana";
  - IDIGER y el voluntariado de gestión del riesgo, si hay convocatoria abierta.

  Elegir de 3 a 5 que tengan **fecha futura** (entre el 16 dic 2026 y el 28 feb 2027) y lugar en Bogotá. Por cada una, anotar en `docs/research/fuentes-datos.md`: la URL, la fecha de consulta, qué se tomó y la fecha y el lugar exactos.
- [ ] **Step 2: Pruebas** en `public-calls.test.ts`:
  - `every public call links an https .gov.co source`;
  - `every public call has a session between 2026-12-16 and 2027-02-28`;
  - `onsite public calls are inside Bogotá` (lat 4.45–4.85, lng −74.25 – −73.95);
  - `public calls are not marked as sample`;
  - `public calls start as drafts until the author approves them`: cada una tiene `status: 'draft'`, salvo las que figuren en `APPROVED_BY_AUTHOR: string[]`.
  - En `to-sql`, la prueba existente se amplía con `re-running the seed deletes public calls by id before inserting`.
- [ ] **Step 3: Correr las pruebas y ver que fallan. Transcribir las convocatorias** (resumen propio, causa, coordenadas del lugar tomadas del mapa) **y ver que pasan.** Regenerar `seed/bogota.sql`.
- [ ] **Step 4: Cargar en local** (`pnpm seed:local`) y en preview, rama `main`: `aws amplifygen3 db query --file <scratch>.sql --env preview --branch-arn <main>`. Como borradores no aparecen todavía.
- [ ] **Step 5: ⚠️ Revisión del autor.** Mostrar cada convocatoria: título, resumen, fechas, lugar y enlace. Las que el autor apruebe van a `APPROVED_BY_AUTHOR`; se regenera, se recarga en preview y se verifica que aparecen con "Convocatoria pública".
- [ ] **Step 6:** Commit `feat(seed): real Bogotá district volunteering calls, reviewed by the author`.

### Task 9: Cierre de S2

- [ ] **Step 1:**
  - `pnpm typecheck && pnpm lint && pnpm test && pnpm test:integration && pnpm build`, todo en verde;
  - `aws amplifygen3 local db lint` limpio.
- [ ] **Step 2: PR.** Abrir el PR `feat/s2-descubrir` → `main` con la skill `mattpocock-skills:pr`. Antes del merge, el autor lo revisa con la URL de vista previa del PR.
- [ ] **Step 3: Después del merge** (el despliegue a preview es automático):
  - las migraciones se aplican en la rama `main` de preview;
  - recargar la semilla si cambió;
  - en Chrome, sobre `https://preview.social-volunteer.argenh.dev`, recorrer buscar → mapa → ficha → favorito → registro con la casilla de privacidad. Borrar después los usuarios de prueba, **solo los creados por la prueba**, filtrando por su correo.
- [ ] **Step 4: README.** Agregar la sección "Buscar y mapa" (cómo obtener `LOCATION_API_KEY` en local) y una captura de evidencias del mapa en `docs/evidencias/03-busqueda-mapa.png`.
