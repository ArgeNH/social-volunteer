# Investigación: Rendimiento, SEO técnico/internacional y GEO en Cerca

Fecha: 2026-12-13. Stack auditado: Next.js `16.5.1`, React `19.3.1`, `next-intl` `4.17.1`, `maplibre-gl` `6.21.0`, AWS Amplify Gen 3 (`@aws-amplifygen3/adapter-nextjs`).

Documento de referencia basado únicamente en fuentes primarias (documentación instalada de Next.js `16.5.1` en `node_modules/next/dist/docs/`, código fuente instalado de `next-intl`, `web.dev`, Google Search Central, Schema.org, `llmstxt.org`, documentación oficial de crawlers de OpenAI, Anthropic y Perplexity, y el código fuente actual del repositorio). No prescribe un plan de implementación; sirve como insumo factual para la sesión de decisiones (`/grill-with-docs`).

---

## 1. Rendimiento (Performance y Core Web Vitals en Next.js 16.5.1)

### 1.1 Umbrales de Core Web Vitals (`web.dev`)

Según `web.dev` (https://web.dev/articles/vitals), una página alcanza el estado **Good** cuando al menos el **percentil 75** de las cargas reales (móvil y escritorio, medido en campo vía CrUX / PageSpeed Insights / Google Search Console) cumple estos umbrales:

| Métrica                             | Qué mide                                                                      | Good       | Needs Improvement | Poor       | Palancas principales (`web.dev`)                                                                                                                                                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------- | ---------- | ----------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **LCP** (Largest Contentful Paint)  | Velocidad de carga del elemento principal visible                             | `≤ 2.5 s`  | `2.5 s – 4.0 s`   | `> 4.0 s`  | Reducir TTFB (caché/CDN), eliminar recursos que bloquean el render, comprimir/dimensionar imágenes (WebP/AVIF), no hacer lazy-load al recurso LCP y hacerlo descubrible en el HTML inicial con `preload` / `fetchPriority="high"`. |
| **INP** (Interaction to Next Paint) | Latencia de respuesta a clics, toques y teclado durante todo el ciclo de vida | `≤ 200 ms` | `200 ms – 500 ms` | `> 500 ms` | Dividir tareas largas (`> 50 ms`) en el hilo principal, reducir JS inicial e hidratación innecesaria, mantener callbacks de eventos ligeros y evitar _layout thrashing_.                                                           |
| **CLS** (Cumulative Layout Shift)   | Estabilidad visual (desplazamientos inesperados del layout)                   | `≤ 0.1`    | `0.1 – 0.25`      | `> 0.25`   | Declarar `width`/`height` o `aspect-ratio` en imágenes/medios, reservar espacio para contenido dinámico o fallbacks de carga, animar solo con `transform` y `opacity`.                                                             |

### 1.2 APIs y modelo de rendimiento en Next.js 16.5.1

Verificado directamente en la documentación instalada del paquete (`node_modules/next/dist/docs/app/`):

- **Modelo de caché (`Cache Components` vs modelo previo)**:
  - Next.js 16 introduce **Cache Components** (`cacheComponents: true` junto con `partialPrefetching: true` en `next.config.ts`) y la directiva `'use cache'` aplicable tanto a funciones de datos (_data-level_) como a componentes/páginas (_UI-level_), emparejada con `cacheLife(...)` y `cacheTag(...)` (`node_modules/next/dist/docs/app/getting-started/caching.md`, `node_modules/next/dist/docs/app/api-reference/config/next-config-js/cacheComponents.md`).
  - Sin `cacheComponents: true`, rige el modelo anterior documentado en `node_modules/next/dist/docs/app/guides/caching-without-cache-components.md` (con segmentos configurados mediante `export const dynamic = 'force-dynamic'`, `revalidate`, etc.).
- **Streaming y `<Suspense>`** (`node_modules/next/dist/docs/app/guides/streaming.md`):
  - El App Router envía un **static shell** inmediato (layout, navegación y fallbacks) y hace streaming progresivo de chunks HTML + payload de componentes por cada límite `<Suspense>` o archivo `loading.tsx`.
  - Advertencia explícita de la doc: para contenido visible, omitir `fallback` o usar `fallback={null}` deja la región vacía mientras carga y **puede causar CLS** al aparecer el contenido (`streaming.md`, sección _Choosing a fallback_).
- **Imágenes (`next/image`)** (`node_modules/next/dist/docs/app/api-reference/components/image.md`):
  - En Next.js 16, la prop `priority` está **deprecada** (`v16.0.0`); se reemplaza por `preload={true}` (inserta `<link rel="preload">` en `<head>`) combinable con `fetchPriority="high"` para recursos LCP, o `loading="eager"` si solo se busca desactivar lazy-loading.
  - Exige `width` y `height` (o `fill`, o import estático) para inferir la relación de aspecto y evitar CLS.
  - **Restricción relevante para mapas externos**: el loader por defecto de Image Optimization **no reenvía headers** (como `Referer` o credenciales) al obtener `src`; si el recurso externo depende de headers o autenticación, la doc recomienda `unoptimized={true}` o servirlo sin proxy (`image.md`, sección `src`).
- **Fuentes (`next/font`)** (`node_modules/next/dist/docs/app/api-reference/components/font.md`):
  - Descarga Google Fonts en _build time_ y las sirve como activos estáticos propios (**cero peticiones del navegador a Google**), aplicando ajuste automático de métricas de fallback (`adjustFontFallback`) para evitar CLS.
  - En fuentes variables (como `Outfit` y `Work_Sans`), no es obligatorio especificar `weight`.
- **Lazy loading y librerías pesadas de cliente (`next/dynamic`)** (`node_modules/next/dist/docs/app/guides/lazy-loading.md`):
  - Para componentes que dependen de módulos que acceden a `window`, `document` o WebGL al importarse (como `maplibre-gl`), la guía recomienda `next/dynamic(() => import(...), { ssr: false })`.
  - **`ssr: false` solo funciona dentro de Client Components**; usar `next/dynamic` sobre un Client Component desde un Server Component no realiza code splitting automático (`lazy-loading.md`).
  - Con `loading` o `ssr: false`, `next/dynamic` crea su propio `<Suspense>` usando `loading` como fallback (útil para reservar altura y evitar CLS).
  - Para librerías usadas solo tras una interacción, se recomienda `import('...')` dinámico dentro del manejador de evento.
- **Análisis de bundles con Turbopack** (`node_modules/next/dist/docs/app/guides/package-bundling.md`):
  - Disponible desde Next.js `16.1`: `pnpm next analyze` (treemap interactivo con cadenas de importación cliente/servidor) y `pnpm next analyze --output` para guardar snapshots en `.next/diagnostics/analyze`.
  - Desde Next.js `16.4`: `pnpm next analyze export --snapshot <nombre>` exporta el grafo de módulos en JSON Lines para auditoría automatizada.
- **`proxy.ts` (reemplazo de `middleware.ts`)** (`node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`):
  - La convención `middleware.ts` está **deprecada** y fue renombrada a `proxy.ts`.
  - Sin un `matcher` negativo que excluya `_next/static`, `_next/image`, `api` y archivos estáticos, `proxy.ts` se ejecuta en todas las peticiones y puede añadir latencia o interceptar activos estáticos.

---

## 2. SEO técnico e internacional (Next.js 16.5.1 + `next-intl`)

### 2.1 Metadata API y convenciones de archivo en Next.js 16.5.1

Verificado en `node_modules/next/dist/docs/app/`:

- **`metadataBase` y `alternates`** (`api-reference/functions/generate-metadata.md`):
  - `metadataBase` acepta un `string` de URL absoluta o una instancia `URL` (si `generateMetadata` usa `'use cache'`, debe devolverse como `string` serializable). Se define normalmente en el layout raíz para resolver rutas relativas en `openGraph.images`, `twitter.images` y `alternates`. Sin `metadataBase`, las imágenes sociales usan un origen de respaldo y pueden emitir advertencias; otros campos URL pueden quedar relativos.
  - `alternates.canonical` genera `<link rel="canonical" ... />` y `alternates.languages` genera `<link rel="alternate" hreflang="..." href="..." />`, aceptando `'x-default'`.
  - `robots` permite controlar indexación por ruta (p. ej. `{ index: false, follow: false }` en rutas privadas o de autenticación).
- **Streaming metadata y `htmlLimitedBots`** (`api-reference/functions/generate-metadata.md`, sección _Streaming metadata_):
  - Por defecto, Next.js puede enviar la UI inicial antes de que `generateMetadata` termine e inyectar los metadatos en el `<body>` cuando se resuelven (válido para bots que ejecutan JS como `Googlebot`).
  - Para **HTML-limited bots** (que no ejecutan JS, como `facebookexternalhit`), Next.js detecta el `User-Agent` (configurable vía `htmlLimitedBots` en `next.config.ts`) y espera a `generateMetadata` para emitir las etiquetas en `<head>`.
- **`app/sitemap.ts`** (`api-reference/file-conventions/metadata/sitemap.md`):
  - Exporta `default function sitemap(): MetadataRoute.Sitemap` (o `async`). Soporta `alternates.languages` de forma nativa, produciendo `<xhtml:link rel="alternate" hreflang="..." href="..." />` dentro del XML.
  - Es un Route Handler especial cacheado por defecto salvo que use APIs de tiempo de petición o configuración dinámica (o `'use cache'` + `cacheLife` con Cache Components).
- **`app/robots.ts`** (`api-reference/file-conventions/metadata/robots.md`):
  - Exporta `default function robots(): MetadataRoute.Robots` en la raíz de `app/`. Permite declarar reglas diferenciadas por `userAgent` (string o array) y apuntar a `sitemap`.
- **`opengraph-image` y `twitter-image`** (`api-reference/file-conventions/metadata/opengraph-image.md`):
  - Acepta archivos estáticos (`.png`, `.jpg`, `.gif` + `.alt.txt`) o generación dinámica con `ImageResponse` de `next/og`.
  - Límites validados en build: máximo **8 MB** para `opengraph-image` y **5 MB** para `twitter-image`.
  - Precedencia: si una página define explícitamente `openGraph.images` o `twitter.images`, sobrescribe los archivos colocados en el segmento o heredados de layouts padre.
- **JSON-LD recomendado por Next.js** (`guides/json-ld.md`):
  - Renderizar un `<script type="application/ld+json">` nativo en el Server Component (`layout.tsx` o `page.tsx`), **no** `next/script` (porque no es código ejecutable).
  - Sanitizar la salida de `JSON.stringify(jsonLd).replace(/</g, '\\u003c')` para mitigar inyección XSS.
  - Opcionalmente tipar con `schema-dts` y validar con Google Rich Results Test (https://search.google.com/test/rich-results) y Schema Markup Validator (https://validator.schema.org/).

### 2.2 SEO internacional con `next-intl`

Verificado en la documentación oficial de `next-intl` (https://next-intl.dev/docs/routing/configuration y https://next-intl.dev/docs/environments/actions-metadata-route-handlers) y en el código instalado en `node_modules/next-intl/dist/`:

- **Encabezados HTTP `Link` automáticos (`alternateLinks`)**:
  - En `node_modules/next-intl/dist/esm/development/routing/config.js:8`, `alternateLinks` es **`true` por defecto**.
  - En `node_modules/next-intl/dist/esm/development/middleware/middleware.js:104`, cuando `localePrefix !== 'never'`, `alternateLinks` está activo y hay más de un locale, el middleware inyecta automáticamente el header HTTP `Link: <...>; rel="alternate"; hreflang="..."` en respuestas no redirigidas.
  - Si se requiere control explícito en HTML (`<link rel="alternate">`) o en `sitemap.ts` (por ejemplo, cuando las rutas dependen de datos o existen páginas que no tienen equivalente exacto en todos los idiomas), `next-intl` documenta desactivarlo con `alternateLinks: false` en `defineRouting(...)`.
- **Prefijos de idioma (`localePrefix`)**:
  - `localePrefix: 'always'` (actualmente configurado en Cerca) expone URLs distintas y explícitas por idioma (`/es/...`, `/en/...`), lo que evita ambigüedad de indexación frente a `never`.
- **Sitemap multilingüe**:
  - `next-intl` recomienda combinar `app/sitemap.ts` con `routing.locales` para emitir cada URL localizada junto con `alternates.languages` incluyendo `'x-default'`.

### 2.3 Reglas de Google Search Central y Schema.org para una plataforma de voluntariado

Fuentes primarias: Google Search Central (https://developers.google.com/search/docs/specialty/international/localized-versions, https://developers.google.com/search/docs/appearance/structured-data/event, https://developers.google.com/search/docs/appearance/structured-data/organization, https://developers.google.com/search/docs/appearance/structured-data/breadcrumb) y Schema.org (https://schema.org/Event, https://schema.org/Organization, https://schema.org/NGO, https://schema.org/Place, https://schema.org/VirtualLocation, https://schema.org/WebSite, https://schema.org/BreadcrumbList):

- **Reglas `hreflang` (Google Search Central)**:
  - Las anotaciones deben ser **recíprocas** (si `/es/X` apunta a `/en/X`, `/en/X` debe apuntar a `/es/X`) e incluir **autorreferencia** al propio idioma.
  - `x-default` es opcional y señala la página de respaldo cuando ningún idioma coincide con el navegador del usuario; no sustituye a las etiquetas por idioma.
  - Cada variante idiomática debe tener su propio `rel="canonical"` apuntando a sí misma (no apuntar el inglés hacia el español).
- **Datos estructurados aplicables a Cerca**:
  - **`Organization` / `WebSite`** (en la raíz/landing): identifica la plataforma (`name`, `url`, `logo`, `description`) y opcionalmente el sitio.
  - **`Event`** (en páginas de detalle de convocatoria `/[locale]/voluntariados/[id]`):
    - Requisitos de Google para resultados enriquecidos: cada evento debe tener una **URL única** (página hoja) y enfocarse en un solo evento.
    - Propiedades requeridas: `name`, `startDate` (ISO 8601 con zona horaria, p. ej. `-05:00` para Bogotá), `location` (`Place` con `PostalAddress` / `GeoCoordinates` para presenciales, o `VirtualLocation` para remotos).
    - Propiedades recomendadas relevantes: `endDate`, `eventStatus` (`https://schema.org/EventScheduled`), `eventAttendanceMode` (`OfflineEventAttendanceMode` / `OnlineEventAttendanceMode`), `description`, `organizer` (`Organization` / `NGO` con el nombre de la organización), `isAccessibleForFree` (`true` cuando no tiene costo).
  - **`BreadcrumbList`**: requiere mínimo 2 `ListItem` secuenciales (`position: 1, 2, ...`) que coincidan con la navegación visible en la página (p. ej. Inicio → Buscar → Convocatoria).

---

## 3. GEO (Generative Engine Optimization / AI Search)

### 3.1 Crawlers oficiales de IA: búsqueda/citas vs entrenamiento

Cada proveedor separa (con matices distintos) los bots de **entrenamiento de modelos** de los bots de **indexación para búsqueda IA** y los **agentes en vivo iniciados por el usuario**. Fuentes primarias oficiales:

| Proveedor      | User-Agent         | Propósito oficial                                                       | Respeta `robots.txt`             | Control independiente                                                            | Fuente primaria                                                                    |
| -------------- | ------------------ | ----------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **OpenAI**     | `GPTBot`           | Recolección web para entrenamiento de modelos                           | Sí                               | Independiente de `OAI-SearchBot`                                                 | https://platform.openai.com/docs/bots                                              |
| **OpenAI**     | `OAI-SearchBot`    | Indexación y citas en ChatGPT Search                                    | Sí (~24 h de propagación)        | Independiente de `GPTBot`                                                        | https://platform.openai.com/docs/bots                                              |
| **OpenAI**     | `ChatGPT-User`     | Navegación bajo demanda iniciada por el usuario                         | Puede no aplicar `robots.txt`    | Acción directa del usuario                                                       | https://platform.openai.com/docs/bots                                              |
| **Anthropic**  | `ClaudeBot`        | Entrenamiento de modelos                                                | Sí (soporta `Crawl-delay`)       | Independiente de los otros dos                                                   | https://support.anthropic.com/en/articles/8896518                                  |
| **Anthropic**  | `Claude-SearchBot` | Indexación para búsqueda en Claude                                      | Sí (soporta `Crawl-delay`)       | Independiente                                                                    | https://support.anthropic.com/en/articles/8896518                                  |
| **Anthropic**  | `Claude-User`      | Recuperación en vivo iniciada por el usuario                            | Sí (soporta `Crawl-delay`)       | Independiente                                                                    | https://support.anthropic.com/en/articles/8896518                                  |
| **Perplexity** | `PerplexityBot`    | Indexación para resultados/citas de búsqueda (no entrenamiento)         | Sí (~24 h)                       | Independiente                                                                    | https://docs.perplexity.ai/guides/bots                                             |
| **Perplexity** | `Perplexity-User`  | Recuperación en vivo por consulta del usuario                           | Generalmente ignora `robots.txt` | Acción directa del usuario                                                       | https://docs.perplexity.ai/guides/bots                                             |
| **Google**     | `Google-Extended`  | Token de producto para entrenamiento Gemini y grounding fuera de Search | Sí                               | **NO controla AI Overviews ni AI Mode en Search**                                | https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers |
| **Google**     | `Googlebot`        | Rastreo e indexación en Google Search (incluye AI Overviews / AI Mode)  | Sí                               | Control de snippets vía `nosnippet`, `max-snippet`, `data-nosnippet` o `noindex` | https://developers.google.com/search/docs/appearance/ai-features                   |

Puntos clave verificados en estas fuentes:

- Se puede **bloquear entrenamiento** (`GPTBot`, `ClaudeBot`, `Google-Extended`) manteniendo **permitida la visibilidad en búsqueda IA** (`OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `Googlebot`).
- Google declara explícitamente que **no se necesita ningún archivo ni marcado especial de IA** para aparecer como fuente en AI Overviews o AI Mode; aplican las mismas reglas de indexación y elegibilidad de fragmentos de Google Search (https://developers.google.com/search/docs/appearance/ai-features).

### 3.2 Especificación `/llms.txt` y convención `/llms-full.txt` (`llmstxt.org`)

Fuente primaria: https://llmstxt.org/

- **Propósito**: proveer en `/llms.txt` un índice en Markdown limpio y conciso para que agentes e inferencia con LLMs descubran el contenido clave de un sitio sin ruido de HTML, navegación ni scripts.
- **Formato estricto en orden secuencial**:
  1. `# Título` (H1, único elemento estrictamente obligatorio).
  2. `> Resumen breve` (blockquote recomendado de 1–2 frases).
  3. `Base URL: https://.../` (opcional para resolver enlaces relativos).
  4. Bloques de contexto opcionales (párrafos, listas, H3+; **H1 y H2 están reservados**).
  5. Secciones `## Nombre de sección` (H2) con listas de recursos en formato `- [Título](URL): descripción breve`.
- **`/llms-full.txt`**: **no forma parte obligatoria** de la especificación central de `llmstxt.org`; es una convención _de facto_ del ecosistema (usada por plataformas de documentación) que concatena el contenido principal en un único archivo Markdown/texto para ingesta en una sola petición.
- **Limitaciones**: es una propuesta comunitaria voluntaria; no reemplaza `robots.txt`, `sitemap.xml`, metadatos HTML ni datos estructurados, y los motores principales (como Google Search) no la exigen para indexación ni AI Overviews.

### 3.3 Visibilidad SSR / HTML estático frente a CSR

Fuentes primarias: Google Search Central — _Understand the JavaScript SEO basics_ (https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) y Next.js `generate-metadata.md` (`htmlLimitedBots`):

- **Googlebot** procesa páginas JS en tres fases (_Crawling → Rendering en cola con Chromium WRS → Indexing_). Las páginas renderizadas solo en cliente (CSR) dependen de esa cola de renderizado y fallan si el JS o las llamadas de red fallan o están bloqueadas.
- **Bots que no ejecutan JavaScript** (múltiples crawlers de IA, fetchers bajo demanda y previsualizadores de redes sociales) solo leen el **HTML inicial devuelto por el servidor**. Si el listado de contenido, los enlaces `<a href>`, los metadatos `<head>` o el JSON-LD solo aparecen tras `useEffect` en el cliente, resultan invisibles para estos bots.

---

## 4. Snapshot factual del estado actual del repo (`cerca`)

Inspección directa del código fuente a fecha 2026-12-13.

### 4.1 Configuración base, i18n, proxy y seguridad

- **`package.json`**: `next@16.5.1`, `react@19.3.1`, `next-intl@4.17.1`, `maplibre-gl@6.21.0`, `tailwindcss@4.3.3` + `@tailwindcss/turbopack@4.3.3`.
- **`next.config.ts`**:
  - Usa `createNextIntlPlugin('./src/i18n/request.ts')` y reglas de `turbopack` para CSS.
  - **No** habilita `cacheComponents`, `partialPrefetching`, `images` (`remotePatterns`/`formats`), ni `htmlLimitedBots`.
  - Aplica `securityHeaders(...)` a `/:path*` (`src/lib/security-headers.ts`), incluyendo `Content-Security-Policy` con `img-src 'self' data: blob: https://maps.geo.us-east-2.amazonaws.com` y `Referrer-Policy: strict-origin-when-cross-origin`.
- **`amplify.jsonc`**: despliegue con `pnpm dlx @aws-amplifygen3/adapter-nextjs` hacia `.amplify`.
- **`src/lib/env.ts`**: define `SITE_URL` en `serverSchema` (con fallback `http://localhost:3000`, actualmente documentado para correos).
- **`src/i18n/routing.ts`**: `locales: ['es', 'en']`, `defaultLocale: 'es'`, `localePrefix: 'always'`. No declara `alternateLinks` (hereda el valor por defecto `true` de `next-intl`, por lo que emite el encabezado HTTP `Link` en respuestas no redirigidas).
- **`src/proxy.ts`**: usa la convención `proxy` de Next.js 16 con `createMiddleware(routing)` y redirección 308 para búsquedas heredadas (`legacySearchRedirect`). Matcher: `'/((?!api|_next|_vercel|.*\\..*).*)'` (excluye rutas con punto como `robots.txt`, `sitemap.xml`, `llms.txt`, `favicon.ico`).

### 4.2 Rutas, metadatos y renderizado en `src/app/`

| Ruta (`src/app/[locale]/...`)                                                | Tipo / Acceso                         | Renderizado actual                                                                                                                                                                                               | Metadatos actuales (`generateMetadata`)                                                                                                                                                                      |
| ---------------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `layout.tsx`                                                                 | Layout raíz de idioma                 | `generateStaticParams` (`es`, `en`); `NextIntlClientProvider` sin filtro de namespaces                                                                                                                           | `title`, `description` únicamente. Sin `metadataBase`, `alternates`, `openGraph`, `twitter` ni `robots`.                                                                                                     |
| `page.tsx`                                                                   | Pública (landing voluntarios)         | SSR con `export const dynamic = 'force-dynamic'` (`CartelHome`)                                                                                                                                                  | `title`, `description`, `openGraph` (`title`, `description`, `locale`, `type: 'website'`), `other: { 'page-type': 'software', 'site-kind': 'software' }`. Sin `openGraph.images`, `twitter` ni `alternates`. |
| `para-organizaciones/page.tsx`                                               | Pública (landing ONG)                 | SSR con `export const dynamic = 'force-dynamic'` (`CartelHome`)                                                                                                                                                  | `title`, `description`, `openGraph` (`title`, `description`, `locale`, `type: 'website'`). Sin `openGraph.images`, `twitter` ni `alternates`.                                                                |
| `buscar/page.tsx`                                                            | Pública (explorador)                  | Envuelve `<SearchWithMap />` (`'use client'`) en `<Suspense>` **sin `fallback`**. `SearchView` (`src/features/search/search-view.tsx`) obtiene los resultados vía `useEffect` + cliente navegador (`backend()`). | Solo `title`. Sin `description`, `openGraph`, ni resultados SSR en el HTML inicial.                                                                                                                          |
| `voluntariados/[id]/page.tsx`                                                | Pública (detalle convocatoria)        | SSR; usa `React.cache` (`load`) para deduplicar la consulta entre `generateMetadata` y la página.                                                                                                                | `title`, `description` (recorte a 160 caracteres), `openGraph` (`title`, `description`, `locale`, `type: 'article'`). Sin `alternates`, `openGraph.images`, `twitter` ni JSON-LD (`Event`).                  |
| `creditos/page.tsx`, `privacidad/page.tsx`                                   | Públicas (informativas)               | SSR                                                                                                                                                                                                              | Solo `title`. Sin `description` ni `alternates`.                                                                                                                                                             |
| `(auth)/ingresar/page.tsx`, `(auth)/registro/page.tsx`, `favoritos/page.tsx` | Autenticación / usuario               | SSR / cliente                                                                                                                                                                                                    | **Sin `generateMetadata`** (heredan el título/descripción genéricos de `layout.tsx`) y sin `robots: { index: false }`.                                                                                       |
| `admin/page.tsx`, `mis-postulaciones/page.tsx`, `organizacion/**`            | Privadas (redirigen si no hay sesión) | SSR                                                                                                                                                                                                              | Solo `title`. Sin `robots: { index: false }` (aunque redirigen a `/ingresar` para anónimos).                                                                                                                 |

### 4.3 Fuentes, imágenes, mapas y activos estáticos

- **Fuentes (`src/app/[locale]/layout.tsx`)**: carga `Outfit` (`--font-display`) y `Work_Sans` (`--font-body`) con `next/font/google` (`subsets: ['latin']`), sin peticiones externas en tiempo de ejecución.
- **Imágenes**:
  - No existe ningún uso de `next/image` en `src/`.
  - `src/app/[locale]/voluntariados/[id]/page.tsx:177-187` usa `<img src={staticMap} width={640} height={320} loading="lazy" decoding="async" />` para el mapa estático de Amazon Location, con comentario explícito indicando que `next/image` haría proxy de la clave restringida por `Referer`.
  - `src/features/landing/city-backdrop.tsx` usa un `<svg>` inline ligero en la landing para evitar facturación de mapas estáticos por cada visita.
  - `public/landing/` contiene 4 archivos JPEG (`photo-f131313301-500.jpg` 78 KB, `-960.jpg` 213 KB, `photo-f153475486-500.jpg` 57 KB, `-960.jpg` 155 KB; ~503 KB en total) que **no están referenciados en ningún archivo de `src/`** (solo `public/landing/credits.json` se importa en `src/app/[locale]/creditos/page.tsx`).
- **Carga de `maplibre-gl`**:
  - `src/features/search/search-with-map.tsx:9-11`: carga `OpportunityMap` mediante `next/dynamic(..., { ssr: false })` (sin prop `loading`). `OpportunityMap` (`src/features/search/opportunity-map.tsx`) importa `maplibre-gl`, `maplibre-gl/dist/maplibre-gl.css` y configura el worker con `setWorkerUrl`.
  - `src/features/opportunities/opportunity-form.tsx:8`: importa `LocationPicker` (`src/features/opportunities/location-picker.tsx`) de forma **estática/síncrona** (sin `next/dynamic`), y `location-picker.tsx:3-5` importa `maplibre-gl` y `maplibre-gl/dist/maplibre-gl.css` directamente en las rutas `organizacion/oportunidades/nueva` y `organizacion/oportunidades/[id]`.

### 4.4 Brechas factuales observadas (para `/grill-with-docs`)

1. **Ausencia total de archivos raíz de rastreo e indexación**: no existen `src/app/robots.ts` (ni `robots.txt`), `src/app/sitemap.ts` (ni `sitemap.xml`), `public/llms.txt` (ni Route Handler `/llms.txt`), ni `opengraph-image.*` / `twitter-image.*`.
2. **Metadatos incompletos para SEO internacional y redes sociales**: falta `metadataBase` en `src/app/[locale]/layout.tsx`; ninguna ruta define `alternates.canonical`, `alternates.languages` (HTML `hreflang` + `x-default`), `openGraph.images` ni `twitter`. `openGraph.locale` usa `'es'` / `'en'` y `voluntariados/[id]/page.tsx` usa `type: 'article'` sin imagen OG ni URL canónica.
3. **Sin datos estructurados JSON-LD**: `grep` sobre `src/` confirma cero bloques `application/ld+json` (`Organization`, `WebSite`, `Event`, `BreadcrumbList`).
4. **Catálogo de búsqueda (`/buscar`) 100 % CSR y `<Suspense>` sin `fallback`**: `src/app/[locale]/buscar/page.tsx` y `src/features/search/search-view.tsx` no renderizan resultados iniciales en el servidor (invisible para bots que no ejecutan JS) y omiten `fallback` en `<Suspense>` (riesgo de CLS) y `loading` en el `next/dynamic` de `OpportunityMap`.
5. **Páginas de autenticación y utilidades privadas sin directiva `robots: { index: false }`**: `ingresar`, `registro` y `favoritos` tampoco definen `generateMetadata` propio.
6. **Landings sin caché de servidor**: `src/app/[locale]/page.tsx` y `src/app/[locale]/para-organizaciones/page.tsx` declaran `export const dynamic = 'force-dynamic'` (recalculan en cada petición) y `next.config.ts` no adopta `cacheComponents` ni revalidación temporal para datos públicos.
7. **Importación síncrona de `maplibre-gl` en formularios de organización**: `src/features/opportunities/opportunity-form.tsx` importa `LocationPicker` sin `next/dynamic`, incluyendo `maplibre-gl` en el bundle inicial de esas rutas incluso si la oportunidad es remota.
8. **Payload de mensajes i18n completo en cliente**: `src/app/[locale]/layout.tsx:39` monta `<NextIntlClientProvider>` sin acotar mensajes, serializando todo `messages/{locale}.json` al cliente en todas las rutas.
9. **Activos huérfanos en `public/landing/`**: cuatro archivos `.jpg` (~503 KB) sin referencias en `src/`.

---

## Fuentes primarias consultadas

- Next.js `16.5.1` (documentación local instalada):
  - `node_modules/next/dist/docs/app/getting-started/caching.md`
  - `node_modules/next/dist/docs/app/guides/caching-without-cache-components.md`
  - `node_modules/next/dist/docs/app/guides/streaming.md`
  - `node_modules/next/dist/docs/app/guides/lazy-loading.md`
  - `node_modules/next/dist/docs/app/guides/package-bundling.md`
  - `node_modules/next/dist/docs/app/guides/json-ld.md`
  - `node_modules/next/dist/docs/app/api-reference/components/image.md`
  - `node_modules/next/dist/docs/app/api-reference/components/font.md`
  - `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`
  - `node_modules/next/dist/docs/app/api-reference/functions/generate-metadata.md`
  - `node_modules/next/dist/docs/app/api-reference/file-conventions/metadata/sitemap.md`
  - `node_modules/next/dist/docs/app/api-reference/file-conventions/metadata/robots.md`
  - `node_modules/next/dist/docs/app/api-reference/file-conventions/metadata/opengraph-image.md`
- `next-intl` `4.17.1`:
  - https://next-intl.dev/docs/routing/configuration
  - https://next-intl.dev/docs/environments/actions-metadata-route-handlers
  - `node_modules/next-intl/dist/esm/development/routing/config.js`
  - `node_modules/next-intl/dist/esm/development/middleware/middleware.js`
- Core Web Vitals (`web.dev`):
  - https://web.dev/articles/vitals
- Google Search Central y Schema.org:
  - https://developers.google.com/search/docs/specialty/international/localized-versions
  - https://developers.google.com/search/docs/appearance/structured-data/event
  - https://developers.google.com/search/docs/appearance/structured-data/organization
  - https://developers.google.com/search/docs/appearance/structured-data/breadcrumb
  - https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
  - https://developers.google.com/search/docs/appearance/ai-features
  - https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers
  - https://schema.org/Event · https://schema.org/Organization · https://schema.org/NGO · https://schema.org/Place · https://schema.org/VirtualLocation · https://schema.org/WebSite · https://schema.org/BreadcrumbList
- GEO / AI Crawlers y `llms.txt`:
  - https://platform.openai.com/docs/bots
  - https://support.anthropic.com/en/articles/8896518
  - https://docs.perplexity.ai/guides/bots
  - https://llmstxt.org/
