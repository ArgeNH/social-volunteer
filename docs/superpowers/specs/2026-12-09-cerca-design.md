# Cerca — Design

Fecha: 2026-12-09 · Autor: ArgeNH (con Claude) · Estado: aprobado (2026-12-09)

Concepto visual de alto nivel: `docs/concepto.html`.

## 1. Intención y porqué

Cerca es una plataforma web para encontrar voluntariados cerca de ti, por barrio, ciudad, región o país, con toda la información para postularte. Se construye para la hackathon **AWS "Amplify Your Ideas"** (categoría **#social-good**, cierre **15 ene 2027 23:59 PST**).

El problema: las convocatorias de voluntariado están dispersas en redes, WhatsApp y webs de ONG. Nadie te dice qué hay a 15 minutos de tu casa este sábado para tu causa, y las organizaciones pequeñas son las más invisibles.

Éxito = (1) quedar entre los ganadores de Social good; (2) una app viva, pulida y confiable en una URL pública durante todo el juzgamiento (hasta finales de feb 2027); (3) una demo convincente con datos verosímiles de Bogotá (ficticios al inicio; reales si encontramos una fuente, ver §11).

Los jueces puntúan cuatro criterios con el mismo peso (25 % cada uno): innovación y uso de AWS, calidad y ejecución, utilidad e impacto, storytelling (video + artículo).

## 2. Objetivos, no-objetivos, anti-objetivos

**Objetivos**
- Plataforma de **dos lados**: voluntarios buscan y se postulan; organizaciones verificadas publican y gestionan.
- Búsqueda global por cercanía (radio en km), país, región y ciudad. Datos semilla en **Bogotá, Colombia**.
- **Todas** las funcionalidades listadas en §6. El autor pidió explícitamente no recortar por trabajar solo.
- UI bilingüe **ES/EN**.
- Impacto medible: horas confirmadas, certificados y tablero público.

**No-objetivos**
- App móvil nativa (la web es responsive).
- Traducir automáticamente el contenido escrito por las organizaciones (se muestra en su idioma original; solo la UI es bilingüe).
- Pagos o donaciones.
- Chat en tiempo real entre voluntario y organización (Gen 3 no tiene realtime/WebSockets).
- Subida de archivos (Gen 3 no tiene storage; la verificación es por datos y enlaces).

**Anti-objetivos** (fallaría aunque "funcione")
- La URL pública caída o pausada durante el juzgamiento.
- Un mapa vacío en la demo.
- Que cualquiera pueda gastar Bedrock sin límite a costa de la cuenta.
- Que una organización falsa publique sin verificación.
- Que se filtren datos personales de voluntarios a otras organizaciones o a anónimos.
- Una app que no cumpla las reglas: fuera del free tier de Amplify, sin la prueba del Agent Toolkit, sin README que permita correrla.

## 3. Restricciones

- **AWS Amplify Gen 3** ("the new AWS Amplify"), free/Basic plan. Proyecto AWS en la región **us-east-2**. Todo recurso regional se crea ahí. No usar Lambda@Edge, StackSets ni recursos multi-región.
- La entrega exige: prueba de que se instaló y usó el **skill de Amplify del AWS Agent Toolkit** (capturas desde el día 1), repo GitHub público `ArgeNH/social-volunteer` con README, video de menos de 3 min, artículo de más de 500 palabras con el costo de operar la app, trabajo original.
- Hechos de Gen 3 que condicionan el diseño (fuente: skill `aws-amplify`):
  - Backend = Postgres gestionado + sign-in + Data API (`/rest`, `/auth`), RLS activo por defecto, cambios de esquema solo por `migrations/`.
  - **No hay cron, funciones serverless, storage ni realtime** en el backend.
  - Integraciones de primera parte: `bedrock`, `s3`, `dsql`. Todo lo demás (SES, Location, Scheduler) va como integración `custom` o por variables y secretos de entorno, siempre **solo del lado servidor**.
  - Extensiones permitidas, entre otras: `earthdistance` + `cube`, `pg_trgm`, `unaccent`, `vector`. `postgis` existe en la nube pero **no en el stack local**, por eso no se usa.
  - El backend solo envía emails de auth. Los emails de la app se envían con SES desde el código del servidor.
  - En el plan gratuito el servicio pausa un backend sin uso. `backend resume` lo reactiva.
- Presupuesto AWS: **menos de 10 USD/mes** (plan pagado, sin créditos). Recomendado: límite de gasto en AWS Settings > Billing por encima de ese tope, más un AWS Budget con alerta al 80 %. El tope diario de IA se calibra para no superar unos 3 USD/mes.
- Dominio: el autor tiene **dominio propio**. Se usa como dominio de la app en Amplify y como remitente verificado en SES (DKIM/SPF), y restringe la API key de Location. Se configura en S1.
- Tiempo: un desarrollador, unas 2 h/día, unas 70 h hasta el 15 ene. Navidad y Año Nuevo caen en S3–S4.
- Node 22.12+, Next.js ≥ 16.2 (para el adaptador de Gen 3 sin advertencias).

## 4. Enfoques considerados

| Enfoque | Ventajas | Costos | Decisión |
|---|---|---|---|
| **A. Next.js (App Router) en Gen 3** | Un solo proyecto, SSR para fichas compartibles (SEO y previews en WhatsApp), adaptador oficial sin configuración, el camino más documentado de Gen 3 | Hay que manejar la caché de Next 16 | **Elegido** por el autor |
| B. React + Vite SPA con API Node (Hono) | Separación clara | Dos piezas que cablear, sin SSR para las fichas | Descartado |
| C. Amplify Gen 2 (DynamoDB/AppSync/Lambda) | Funciones programadas nativas | No es "the new Amplify", geo-búsqueda incómoda en DynamoDB | Descartado |
| Astro 5 con adaptador Gen 3 | Páginas públicas muy rápidas, adaptador nuevo | App muy interactiva: islas, dos estilos de componentes, menos ejemplos | Considerado y descartado por el autor |

## 5. Arquitectura decidida

```
Navegador (ES/EN)
   │ HTTPS
   ▼
Amplify Gen 3 app (Next.js 16, us-east-2)
   ├─ Páginas SSR + Server Actions + Route Handlers (/api/*)
   ├─ Backend Gen 3: Postgres gestionado (RLS) + Auth (email+password, Google)
   ├─ Integración bedrock ──► Amazon Bedrock (LLM + embeddings)
   ├─ custom: SES ─────────► Amazon SES (emails transaccionales y resumen)
   └─ custom: Location ────► Amazon Location Service (mapas, geocodificación)

Amazon EventBridge Scheduler ──(HTTPS + secreto compartido)──► /api/jobs/* (recordatorios, resumen semanal)
```

- **Auth**: `backend.auth` con `emailAndPassword` + `socialProviders.google`. Todo usuario es voluntario; la pertenencia a organizaciones va en `org_members`; el admin es `profiles.is_admin`. Buscar y ver fichas no requiere login. Postular, publicar, favoritos y reseñas sí.
- **Acceso a datos**: lecturas públicas y propias desde el cliente o el servidor con la publishable key + RLS. Operaciones privilegiadas (aprobar organizaciones, agregados del tablero, jobs) en el servidor con el cliente admin, nunca expuesto al navegador.
- **Geo-búsqueda**: `earthdistance` (`ll_to_earth`, `earth_box`, `earth_distance`) con índice GiST, envuelto en una función SQL en `public` para la Data API.
- **Búsqueda en lenguaje natural** (Bedrock):
  1. Un LLM pequeño convierte la frase en filtros estructurados JSON (causa, días, franja horaria, lugar, radio, remoto).
  2. Búsqueda híbrida: filtros geo/fecha + ranking por similitud de embeddings (`vector`) + texto completo (`unaccent`/`pg_trgm`) de respaldo.
  - Sin login, con **rate limit por IP** (unas 20/hora) y **tope diario global**. Al superarlo, cae a búsqueda por filtros con un aviso.
- **Importador de convocatorias** (Bedrock): la organización pega texto o una URL. El servidor descarga la URL (solo http/https, tamaño y tiempo limitados), el LLM devuelve la ficha estructurada, la organización revisa y guarda como borrador. Nunca publica sin revisión humana.
- **Emails** (SES): postulación recibida (a la organización), aprobada o rechazada (al voluntario), recordatorio 24 h antes, resumen semanal de oportunidades cerca en tus causas (opt-in). Idempotencia con una tabla `email_log`.
- **Jobs**: EventBridge Scheduler (us-east-2) llama cada hora a `/api/jobs/reminders` y cada semana a `/api/jobs/digest` con un secreto en el header. Las rutas rechazan sin secreto.
- **Mapa**: Amazon Location (Maps + Places) con MapLibre GL JS en el cliente. API key de Location restringida a los dominios de la app. La geocodificación se hace en el servidor.
- **Certificados**: PDF generado bajo demanda en el servidor con un código de verificación. Página pública `/verificar/[codigo]`.
- **i18n**: rutas con prefijo de idioma (`/es`, `/en`). ES por defecto. Idioma guardado en el perfil.

## 6. Funcionalidades (alcance completo)

**Descubrir**
- "Cerca de mí" (geolocalización del navegador o ciudad elegida) + radio en km + mapa con pines por causa y lista sincronizada.
- Filtros: país, región, ciudad, causa, fecha/día, remoto/presencial.
- Búsqueda en lenguaje natural (§5).
- Favoritos.

**Ficha del voluntariado**: título, organización (con insignia de verificada), causa (lista fija alineada a los ODS), descripción, ubicación en mapa o "remoto", fechas (puntual o recurrente, con texto de recurrencia), duración, cupos totales y disponibles, requisitos (edad mínima, habilidades, idiomas), qué incluye (transporte, comida, certificado), contacto, reseñas de la organización, botón compartir.

**Postulación y gestión**
- El voluntario se postula con un mensaje opcional. Estados: pendiente → aprobada/rechazada; el voluntario puede cancelar.
- Aprobación manual o automática por oportunidad (`auto_approve`). Con automática se aprueba hasta llenar cupos.
- Panel de la organización: sus oportunidades (borrador/publicada/cerrada), postulaciones, confirmar horas.
- Panel del voluntario: postulaciones, horas, certificados, favoritos.

**Impacto medible**
- La organización confirma las horas de cada voluntario aprobado después de la jornada.
- Certificado PDF por oportunidad o acumulado, con código verificable.
- Tablero público: horas totales, voluntarios activos, organizaciones y oportunidades, por ciudad y por causa.

**Confianza**
- Verificación de organizaciones: registro con nombre, NIT o registro legal, web y redes, descripción y ciudad. Queda `pendiente`: puede crear borradores pero no publicar. El admin aprueba o rechaza con motivo desde `/admin`.
- Reseñas 1–5 + comentario, solo de voluntarios con horas confirmadas en esa organización, una por voluntario y organización.
- Reportar fichas o reseñas → cola de moderación en `/admin`.

**Avisos**: emails de §5. Preferencias de email en el perfil.

**Idioma**: UI completa en ES y EN.

## 7. Modelo de datos (borrador; el builder lo refina)

Todas las tablas en `public`, con grants, RLS y políticas en su migración. Las columnas de dueño son `text default auth.uid()`.

- `profiles` (user_id pk, is_admin, display_name, locale, home_city, home_lat, home_lng, favorite_causes, digest_opt_in, adult_confirmed_at)
- `org_members` (org_id, user_id, role owner|member): una persona puede ser voluntaria y miembro de una o más organizaciones a la vez
- `organizations` (id, owner_user_id, name, legal_id, website, socials jsonb, description, city, region, country, status pending|verified|rejected, rejection_reason, verified_at)
- `opportunities` (id, org_id, title, description, cause, is_remote, address, city, region, country, lat, lng, schedule_type one_off|recurring, recurrence_text (descripción para humanos), min_age, skills, languages, includes jsonb, contact, auto_approve, status draft|published|closed, embedding vector, search tsvector)
- `opportunity_sessions` (id, opportunity_id, starts_at, ends_at, spots_total): cada fecha concreta. Una oportunidad puntual tiene 1 sesión; una recurrente genera sesiones para las próximas 8 semanas desde una regla simple (días de la semana + hora)
- `applications` (id, session_id, volunteer_id, status, message, created_at; único por sesión y voluntario). Cupos, auto-aprobación, recordatorios y horas van por sesión
- `hour_logs` (id, application_id, hours, date, confirmed_by, confirmed_at)
- `certificates` (id, volunteer_id, code único, scope, total_hours, issued_at)
- `favorites` (user_id, opportunity_id)
- `reviews` (id, org_id, volunteer_id, rating, comment, created_at; único por organización y voluntario)
- `reports` (id, target_type, target_id, reporter_id, reason, status)
- `ai_usage` (bucket, window_start, count): rate limit y tope diario
- `email_log` (kind, ref_id, recipient, sent_at; único por kind, ref y recipient)

Reglas de RLS clave:
- Anónimos leen solo oportunidades `published` de organizaciones `verified`.
- Una organización ve solo las postulaciones de sus oportunidades.
- Un voluntario ve solo lo suyo.
- Los agregados del tablero nunca exponen filas individuales.
- La organización ve nombre y email del voluntario **solo cuando aprueba** su postulación (antes ve nombre y mensaje). No se pide teléfono.
- Solo mayores de 18: el voluntario confirma su mayoría de edad al postularse por primera vez (`adult_confirmed_at`). Aviso de privacidad (Ley 1581 de Colombia) en el registro.

## 8. Seguridad y operación

- Secretos (Google client secret, claves de SES/Location, secreto de jobs) en `aws amplifygen3 var set --secret`. Nunca en `NEXT_PUBLIC_*` ni en el repo. `.secrets/` y `.env*` en `.gitignore`.
- Rutas que llaman a Bedrock: rate limit + validación de entrada + tope de tokens.
- El importador por URL bloquea IPs privadas o de metadatos (SSRF) y limita tamaño y tiempo.
- Headers de seguridad (CSP con el dominio del backend y Location en `connect-src`, HSTS) vía `headers()` de Next.
- `db lint` antes de cada deploy con migraciones.
- Producción (`-e production`) solo con confirmación explícita del autor.
- Mantener el backend activo durante el juzgamiento: un job semanal liviano lo usa, y en el README se explica `backend resume`.
- SES: pedir acceso de producción en S1 (sale de sandbox). Verificar el dominio o remitente.

## 9. Calidad y pruebas

- TypeScript estricto. Pruebas unitarias (Vitest) para lógica no trivial: parseo de la búsqueda NL, rate limit, elegibilidad de reseñas, auto-aprobación con cupos, idempotencia de emails.
- Pruebas de políticas RLS con usuarios de cada rol contra el stack local.
- Un smoke test E2E (Playwright) del flujo principal: buscar → ver ficha → postular → aprobar → confirmar horas → certificado.
- Estados vacíos, de carga y de error en cada pantalla. Responsive desde 360 px. Accesible (foco visible, contraste, labels).

## 9b. Ingeniería y flujo de trabajo (aprobado por el autor)

- **Lenguaje:** TypeScript, última versión estable, con `strict`, `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes`. `any` prohibido por lint.
- **Proyecto:** pnpm. Node fijado en `.nvmrc` y `engines` (≥ 22.12). `.editorconfig`.
- **Validación:** Zod en cada frontera: formularios, route handlers, respuestas de Bedrock y variables de entorno al arrancar.
- **Lint y formato:** ESLint flat config (`typescript-eslint` strict-type-checked, `eslint-config-next`, `jsx-a11y`, orden de imports) + Prettier.
- **Hooks:** Lefthook. `pre-commit` corre lint y formato de los archivos staged + typecheck. `commit-msg` corre commitlint.
- **Commits:** Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`, `ci:`). Los mensajes terminan con la línea de co-autoría de Claude cuando aplique.
- **Ramas:** una rama por funcionalidad → PR a `main`. `main` protegida: merge solo con la CI en verde.
- **CI (GitHub Actions)** en cada PR: install, typecheck, lint, Vitest, `next build`, gitleaks. `db lint` cuando cambian migraciones. E2E Playwright contra la URL de preview de Amplify del PR.
- **Deploys:** Amplify conectado al repo. Los PR obtienen URL de preview y `main` va a `preview`. **Producción solo por promoción manual con confirmación del autor.**
- **Mantenimiento:** Dependabot (npm + GitHub Actions). Licencia MIT (confirmar en las reglas oficiales). Plantilla de PR. README con cómo correrlo localmente, arquitectura, costos y prueba del Agent Toolkit.
- **Dominio:** un subdominio del dominio propio del autor (p. ej. `cerca.<dominio>`), con remitente SES en ese subdominio (DKIM/SPF).

## 10. Hitos semanales (cada semana tendrá su propio plan de implementación)

| Semana | Fechas | Entregable demostrable |
|---|---|---|
| S1 | 9–15 dic | Toolkit + skill de Amplify con capturas; verificar Gen 3 en us-east-2; app Next.js desplegada en `preview` y conectada a GitHub; auth email+Google con perfiles y roles; migraciones del modelo; datos semilla de Bogotá (≥ 40 oportunidades, ≥ 10 organizaciones ficticias marcadas como ejemplo); solicitud de SES a producción; i18n base |
| S2 | 16–22 dic | Búsqueda por cercanía y filtros, mapa Location + lista, ficha completa, favoritos |
| S3 | 23–29 dic | Postulaciones y estados, auto-aprobación, panel de organización, registro y verificación de organizaciones + `/admin`, emails SES, Scheduler + recordatorios |
| S4 | 30 dic–5 ene | Bedrock: búsqueda NL (con rate limit) e importador; horas, certificados y verificación; reseñas; reportes y moderación |
| S5 | 6–12 ene | Tablero de impacto, resumen semanal, pulido responsive y a11y, pruebas E2E, README, deploy a producción |
| Cierre | 13–15 ene | Video de menos de 3 min, artículo de más de 500 palabras con el costo real medido, etiqueta #social-good, envío |

Si se pierden días, el orden de recorte es: resumen semanal → reportes/moderación → certificado acumulado (queda el por oportunidad).

## 11. Decisiones del builder

Marcadas como **decisión de Claude** (el autor puede corregirlas al revisar):
- Tailwind CSS para estilos. `next-intl` para i18n. MapLibre GL JS para el mapa. Vitest + Playwright para pruebas.
- Modelos de Bedrock: un modelo pequeño y barato de la familia Claude Haiku o Amazon Nova para extracción, y Titan Text Embeddings v2 para embeddings, vía inference profile disponible en us-east-2. Se fijan por variable, nunca en el código.
- Lista inicial de causas (alineadas a ODS): ambiente, animales, educación, salud, hambre y pobreza, igualdad e inclusión, niñez y personas mayores, emergencias y gestión de riesgo.
- Rate limit: 20 búsquedas NL por IP por hora, tope global diario configurable.
- Jobs: EventBridge Scheduler → EventBridge API destination (sin código). Si eso no encaja, un Lambda mínimo en us-east-2.
- Datos semilla: **ficticios por ahora**, verosímiles y marcados en la UI como ejemplo. En S1–S2 se investiga una fuente real de convocatorias (portales de datos abiertos de Colombia y Bogotá, redes nacionales de voluntariado, ONG que acepten publicar). Si aparece una fuente usable y con permiso, se importa antes del video.
- Oportunidades recurrentes como sesiones concretas (`opportunity_sessions`); la postulación es por sesión.
- Organizaciones con varios miembros (`org_members`); una persona puede ser voluntaria y miembro a la vez.
- Contacto: email del voluntario visible para la organización solo tras aprobar; solo mayores de 18.

Queda al builder: estructura de carpetas, librería de PDF, diseño visual de detalle (siguiendo el lenguaje de `docs/concepto.html`: amarillo y rojo de Bogotá, Familjen Grotesk + Atkinson Hyperlegible), nombres exactos de columnas y políticas.
