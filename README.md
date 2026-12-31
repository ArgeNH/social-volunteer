# Una Mano

**Voluntariado cerca de ti.** Plataforma cívica bilingüe (ES/EN) que conecta voluntarios con organizaciones verificadas y convocatorias públicas mediante **Voluntariados** (_Opportunities_) con **Fecha** (_Session_), ubicación real en mapa y trazabilidad de **Horas confirmadas** (_Confirmed Hours_). Empieza en Bogotá y está abierta a toda Colombia y el mundo.

Proyecto construido para el hackathon **AWS Amplify Your Ideas** (`#social-good`) con **AWS Amplify Gen 3** y el **AWS Agent Toolkit**.

- **Producción:** [https://social-volunteer.argenh.dev](https://social-volunteer.argenh.dev) _(entorno `production` en `us-east-2`)_
- **Vocabulario de dominio:** [`GLOSSARY.md`](GLOSSARY.md)
- **Sistema visual:** [`DESIGN.md`](DESIGN.md) y [`docs/brand-guidelines.md`](docs/brand-guidelines.md)
- **Concepto y diseño inicial:** [`docs/concepto.html`](docs/concepto.html) · [`docs/superpowers/specs/2026-12-09-cerca-design.md`](docs/superpowers/specs/2026-12-09-cerca-design.md)

> El nombre viene de _«echar una mano»_ (_lend a hand_ en inglés). Internamente la app de Amplify Gen 3 y algunos documentos conservan el nombre original `cerca`.

---

## El problema y la propuesta de valor

Quienes quieren ayudar en su ciudad suelen toparse con convocatorias dispersas en redes sociales, sin fecha clara, sin ubicación verificable ni forma de saber si la organización es legítima. A su vez, las organizaciones locales pierden horas gestionando inscripciones a mano y confirmando asistencia.

**Una Mano** resuelve el ciclo completo en un solo lugar:

1. **Descubrimiento local con mapa y lenguaje natural:** búsqueda por radio geográfico (`earthdistance` de PostgreSQL), causa, modalidad (presencial o remota), mapa interactivo y búsqueda en lenguaje natural con Amazon Bedrock (`/buscar`).
2. **Transparencia y confianza:** organizaciones verificadas por moderación (`/admin`), distinción explícita entre **Voluntariados** con inscripción interna, **Convocatorias públicas** (_Public Calls_, enlace externo a la organización) y **Ejemplos** (_Sample Opportunities_, nunca indexados ni abiertos a postulación).
3. **Ciclo completo del voluntario:** postulación por **Fecha** (`/voluntariados/[id]`), favoritos (`/favoritos`), seguimiento en `/mis-postulaciones`, recordatorios automáticos 24 h antes, **Horas confirmadas** por la organización al terminar la **Jornada**, **Certificado** con código público verificable (`/verificar/[code]`) y **Reseñas** (_Reviews_) habilitadas solo con horas confirmadas > 0.
4. **Herramientas para organizaciones:** registro y perfil público (`/organizaciones/[id]`), publicación de **Voluntariados** y **Fechas**, importador asistido con IA desde texto libre (`/organizacion`), gestión de postulaciones y confirmación de horas.
5. **Impacto público y recurrencia sin spam:**
   - **Tablero de impacto** público (`/impacto`) con cifras agregadas (**Horas confirmadas**, **Voluntarios activos**, organizaciones verificadas y **Voluntariados** publicados por causa y ciudad), excluyendo siempre **Ejemplos** y registros ocultos, servido mediante función SQL agregada sin exponer datos personales.
   - **Preferencias y Resumen semanal** (`/perfil` + `/api/jobs/digest`): correo semanal opcional los jueves a las 8:00 a. m. COT con hasta 5 **Voluntariados** con **Fecha** en los próximos 14 días (en un radio de 25 km o remotos), sin correos vacíos, idempotente y con baja sin iniciar sesión mediante un enlace firmado con HMAC: el del correo pide confirmar (`/baja-resumen`) y el botón nativo del cliente de correo la aplica en un clic (`POST /api/digest/unsubscribe`).
6. **Moderación y seguridad:** **Reportes** (_Reports_) sobre **Voluntariados** o **Reseñas**, panel de administración y aislamiento de datos mediante Row Level Security (RLS) en PostgreSQL.

---

## Arquitectura en AWS (`us-east-2`)

Toda la infraestructura regional opera en **`us-east-2` (Ohio)** sobre **AWS Amplify Gen 3** y servicios administrados de pago por uso.

```mermaid
flowchart LR
  User["Voluntarios y Organizaciones (Web ES/EN)"] --> AmplifyWeb["AWS Amplify Gen 3 Hosting (Next.js 16 SSR/ISR)"]
  User --> Location["Amazon Location Service (Tiles MapLibre GL)"]

  AmplifyWeb --> AmplifyBackend["Amplify Gen 3 Backend (Data API + Auth)"]
  AmplifyBackend --> Postgres["PostgreSQL administrado (RLS + earthdistance + unaccent)"]
  AmplifyBackend --> GoogleOAuth["Google OAuth 2.0 (Sign-in opcional)"]

  AmplifyWeb --> Bedrock["Amazon Bedrock (us.amazon.nova-micro-v1:0)"]
  AmplifyWeb --> SES["Amazon SES SMTP (us-east-2)"]
  AmplifyBackend --> SES

  Rules["Amazon EventBridge (reglas programadas)"] --> Destinations["Destinos de API (conexión con x-job-secret)"]
  Destinations -->|"POST /api/jobs/reminders (cada hora)"| AmplifyWeb
  Destinations -->|"POST /api/jobs/digest (jueves 8:00 COT / 13:00 UTC)"| AmplifyWeb
```

### Servicios de AWS utilizados

| Servicio (región `us-east-2`) | Rol en Una Mano                                                                                                                           | Detalles clave                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AWS Amplify Gen 3**         | Hosting Next.js 16 (App Router, SSR/ISR, `next-intl`) + Backend administrado (PostgreSQL con RLS + Auth)                                  | Migraciones SQL en [`migrations/`](migrations/); extensiones `earthdistance`, `unaccent` y `pg_trgm`; Auth con correo/contraseña y Google OAuth; entornos `preview` y `production` aislados.                                                                                                                                                                                                          |
| **Amazon Bedrock**            | Búsqueda en lenguaje natural (`/buscar`) e importación estructurada de **Voluntariados** para organizaciones                              | Modelo `us.amazon.nova-micro-v1:0` vía integración Bedrock de Amplify. Degrada a búsqueda simple si no está configurado. Cuotas por IP/hora, globales/día y por organización/día registradas en `public.ai_usage`.                                                                                                                                                                                    |
| **Amazon SES**                | Correos de autenticación (verificación/recuperación) y transaccionales (postulaciones, decisiones, recordatorios y **Resumen semanal**)   | SMTP en `email-smtp.us-east-2.amazonaws.com:587` con TLS obligatorio; dominio `social-volunteer.argenh.dev` verificado con DKIM/DMARC y acceso a producción concedido.                                                                                                                                                                                                                                |
| **Amazon Location Service**   | Mapas interactivos en `/buscar`, selector de ubicación para organizaciones y geocodificación de ciudad base en `/perfil`                  | API key pública restringida por dominio con `geo-maps:GetTile`, `geo-maps:GetStaticMap` y `geo-places:Geocode` (`places.geo`) consumida con MapLibre GL JS y Places v2. Si falta la clave, el mapa degrada con aviso y la lista sigue funcionando; si `geo-places:Geocode` aún no está habilitado en la clave, `/perfil` usa un catálogo integrado de ciudades principales de Colombia como respaldo. |
| **Amazon EventBridge**        | Reglas programadas que llaman a destinos de API, con una conexión que agrega la cabecera `x-job-secret` (comparada con `timingSafeEqual`) | **Recordatorios:** cada hora (`POST /api/jobs/reminders`, 24 h antes de la **Fecha**, horas por confirmar al terminar y reintento de los correos fallidos del último día, idempotente en `email_log`). **Resumen semanal:** jueves 8:00 a. m. COT / `13:00 UTC` (`POST /api/jobs/digest`, idempotente en `digest_log`). Cada entorno tiene sus dos reglas y sus dos destinos.                         |

---

## Costos y topes de gasto (< $10 USD/mes)

### Costo medido: del 10 al 21 de diciembre de 2026

**$0.33 USD en 12 días**, sumando `preview`, `production` y el desarrollo local. Fuente: AWS Cost Explorer, consultado el 21 de diciembre; AWS puede ajustar las cifras hasta cerrar el mes.

| Servicio                                           | Uso medido                                                        | Costo medido (USD) |
| -------------------------------------------------- | ----------------------------------------------------------------- | ------------------ |
| **Amazon Location Service**                        | 2 029 tiles, 463 peticiones de mapa base y 10 búsquedas de ciudad | $0.318             |
| **Amazon SES**                                     | 12 correos                                                        | $0.002             |
| **Amazon Bedrock** (`us.amazon.nova-micro-v1:0`)   | ~13 000 tokens de entrada y ~3 000 de salida                      | $0.001             |
| **Amazon EventBridge**                             | 345 llamadas a los destinos de API                                | < $0.001           |
| **AWS Amplify Gen 3**                              | Plan Basic, sin cargos en Cost Explorer                           | $0.00              |
| **Otros** (Cost Explorer, Secrets Manager y otros) | Consultas de administración                                       | $0.011             |
| **Total medido**                                   |                                                                   | **$0.33**          |

### Costo estimado al mes

Proyección con tráfico comunitario bajo, no una medición. El mapa es el gasto principal: al ritmo medido serían unos $0.80 al mes.

| Servicio                                         | Plan / Uso estimado mensual                                                                       | Costo estimado (USD/mes) |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------ |
| **AWS Amplify Gen 3**                            | Plan Basic (gratuito): hosting Next.js, PostgreSQL administrado y Auth dentro de cuotas gratuitas | $0.00                    |
| **Amazon Bedrock** (`us.amazon.nova-micro-v1:0`) | Hasta 500 búsquedas NL/día e importaciones puntuales (~500–2 000 invocaciones/mes)                | $0.05 – $0.50            |
| **Amazon SES**                                   | Correos de auth, notificaciones, recordatorios y **Resumen semanal** (< 1 000 correos/mes)        | $0.00 – $0.10            |
| **Amazon Location Service**                      | Carga de tiles de mapa (tráfico comunitario bajo)                                                 | $0.10 – $1.00            |
| **Amazon EventBridge**                           | ~1 450 llamadas/mes entre `preview` y `production` (recordatorios y **Resumen semanal**)          | < $0.01                  |
| **Total estimado**                               |                                                                                                   | **< $2 USD/mes**         |

### Topes y controles configurados

- **AWS Budgets (`cerca-mensual-10usd`):** presupuesto mensual de **$10 USD** con alerta automática por correo al **80 %** del gasto real.
- **Límite de gasto en AWS Settings > Billing:** protección adicional a nivel de proyecto.
- **Cuotas de aplicación para Amazon Bedrock** (controladas en `public.ai_usage` y configurables por entorno):
  - `NL_SEARCH_LIMIT_PER_IP_HOUR` (por defecto `20`)
  - `NL_SEARCH_LIMIT_PER_DAY` (por defecto `500`)
  - `IMPORT_LIMIT_PER_ORG_DAY` (por defecto `20`)

---

## Correr localmente (sin pasos ocultos)

### Requisitos previos

- **Node.js** `>= 22.13` (el repositorio incluye [`.nvmrc`](.nvmrc) con `22`)
- **pnpm** `11.1.1` (`corepack enable`)
- **Docker** (Docker Desktop u OrbStack en ejecución para el stack local de Amplify Gen 3)
- **AWS CLI** con soporte para `aws amplifygen3`

### 1. Clonar e instalar dependencias

```bash
git clone https://github.com/ArgeNH/social-volunteer.git
cd social-volunteer
pnpm install --frozen-lockfile
```

### 2. Configurar secretos y variables locales

`amplify.jsonc` referencia `${env:GOOGLE_CLIENT_SECRET}` para el proveedor de Google OAuth. Antes del primer arranque, crea `.secrets/client_secrets.env` (archivo ignorado por Git; puedes usar un valor de prueba si no vas a probar login con Google en local):

```bash
mkdir -p .secrets
cat <<'EOF' > .secrets/client_secrets.env
GOOGLE_CLIENT_SECRET=local-dev-placeholder
EOF
```

Opcionalmente, crea `.env.local` (ignorado por Git) si deseas activar el mapa local, el secreto de jobs o Bedrock:

```bash
cat <<'EOF' > .env.local
# Opcional: sin esta clave la app funciona en modo lista sin mapa
LOCATION_API_KEY=

# Opcional: necesario solo si pruebas POST /api/jobs/reminders, /api/jobs/digest o la baja del Resumen semanal
JOB_SECRET=local-dev-job-secret

# Opcional: URL base para enlaces en correos y certificados (el stack local suele usar 3002)
SITE_URL=http://localhost:3002

# En local el transporte de correo por defecto es "log" (no envía correos reales por SES)
EMAIL_TRANSPORT=log
EOF
```

#### Referencia completa de variables y secretos

| Variable                                  | Ámbito                                                      | Por defecto                                       | Propósito                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AMPLIFY_BACKEND_URL`                     | Pública (inyectada por Amplify)                             | `http://localhost:3001` (local)                   | URL del Data API y Auth del backend de Amplify Gen 3.                                                                                                                                                                                                                                                                                                 |
| `AMPLIFY_BACKEND_PUBLISHABLE_KEY`         | Pública (inyectada por Amplify)                             | `hpk_v1.local` (local)                            | Clave pública para el cliente de navegador (respetando RLS).                                                                                                                                                                                                                                                                                          |
| `LOCATION_API_KEY`                        | Pública (opcional)                                          | `""`                                              | API key de Amazon Location restringida por referer (`geo-maps:GetTile`, `geo-maps:GetStaticMap` y `geo-places:Geocode` en `places.geo` para geocodificar la ciudad base en `/perfil`). Si se omite, el mapa degrada limpiamente; si `geo-places:Geocode` no está habilitado en la clave, `/perfil` usa el respaldo integrado de ciudades colombianas. |
| `SITE_URL`                                | Servidor                                                    | `http://localhost:3000`                           | Origen canónico para SEO, sitemap, enlaces en correos y verificación de **Certificados**.                                                                                                                                                                                                                                                             |
| `EMAIL_TRANSPORT`                         | Servidor                                                    | `log`                                             | `log` en local/pruebas (solo registra destinatario y asunto); `smtp` en preview/producción.                                                                                                                                                                                                                                                           |
| `EMAIL_FROM`                              | Servidor                                                    | `Una Mano <no-reply@social-volunteer.argenh.dev>` | Remitente de correos transaccionales.                                                                                                                                                                                                                                                                                                                 |
| `APP_SMTP_USERNAME` / `APP_SMTP_PASSWORD` | Secretos de servidor                                        | —                                                 | Credenciales SMTP de Amazon SES (obligatorias si `EMAIL_TRANSPORT=smtp`).                                                                                                                                                                                                                                                                             |
| `SES_SMTP_USERNAME` / `SES_SMTP_PASSWORD` | Secretos de Amplify (`amplify.jsonc`)                       | —                                                 | Credenciales SMTP de SES usadas por el servicio de Auth en `preview` y `production`.                                                                                                                                                                                                                                                                  |
| `GOOGLE_CLIENT_SECRET`                    | Secreto de Amplify (`.secrets/client_secrets.env` en local) | —                                                 | Secreto del cliente OAuth Web de Google.                                                                                                                                                                                                                                                                                                              |
| `JOB_SECRET`                              | Secreto de servidor                                         | —                                                 | Secreto compartido para autenticar `POST /api/jobs/reminders`, `POST /api/jobs/digest` y firmar con HMAC los enlaces de baja del Resumen semanal.                                                                                                                                                                                                     |
| `BEDROCK_MODEL_ID` / `BEDROCK_REGION`     | Servidor (integración Bedrock)                              | —                                                 | Modelo y región de Amazon Bedrock. Si no se definen, `/buscar` usa búsqueda estándar sin IA.                                                                                                                                                                                                                                                          |
| `NL_SEARCH_LIMIT_PER_IP_HOUR`             | Servidor                                                    | `20`                                              | Límite horario por IP para búsqueda con IA.                                                                                                                                                                                                                                                                                                           |
| `NL_SEARCH_LIMIT_PER_DAY`                 | Servidor                                                    | `500`                                             | Límite diario global para búsqueda con IA.                                                                                                                                                                                                                                                                                                            |
| `IMPORT_LIMIT_PER_ORG_DAY`                | Servidor                                                    | `20`                                              | Límite diario por organización para el importador asistido con IA.                                                                                                                                                                                                                                                                                    |

### 3. Arrancar el stack local (backend + migraciones + Next.js)

```bash
aws amplifygen3 local run
```

Este comando levanta automáticamente:

- **PostgreSQL local** (`127.0.0.1:5432`) y aplica todas las migraciones pendientes de [`migrations/`](migrations/)
- **Gateway Data API / Auth** (`http://localhost:3001`)
- **Consola local** (`http://localhost:54323`)
- **Mailpit** (`http://localhost:8025`) para inspeccionar correos de autenticación en local
- **Servidor de desarrollo Next.js** (`pnpm dev`, habitualmente en `http://localhost:3002`)

> Usa `aws amplifygen3 local run` como punto de entrada principal porque el backend local confía en el servidor de desarrollo que él mismo lanza. Si el backend ya está arriba y solo necesitas reiniciar el frontend en otro flujo, `pnpm dev` inicia Next.js de forma independiente.

### 4. Cargar datos semilla (Bogotá + Convocatorias públicas)

Con el stack local corriendo, abre otra terminal y ejecuta:

```bash
pnpm seed:local
```

Esto genera [`seed/bogota.sql`](seed/bogota.sql) desde `scripts/seed/run.ts` y lo aplica con `aws amplifygen3 local backend seed --file seed/bogota.sql`. Carga **Convocatorias públicas** reales (fuentes documentadas en [`docs/research/fuentes-datos.md`](docs/research/fuentes-datos.md)) y **Ejemplos** claramente marcados con la insignia _«Ejemplo»_.

Para promover un usuario local a administrador (después de iniciar sesión al menos una vez en la app):

```bash
AMPLIFY_BACKEND_URL=http://localhost:3001 pnpm make-admin tu-correo@ejemplo.com
```

Para detener el stack local sin perder datos:

```bash
aws amplifygen3 local stop
```

---

## Pruebas y verificación

### Verificación rápida (sin base de datos — igual que CI)

```bash
pnpm check       # next typegen && bun check (tipos)
pnpm lint        # bun lint (lee eslint.config.mjs)
pnpm test        # pruebas unitarias (bun test)
pnpm build       # compilación de producción (next build)
```

`pnpm fmt` da formato con `bun fmt`, que lee `.prettierrc.json` y `.prettierignore`. Bun viene fijado en `devDependencies`, así que `pnpm install` basta. Las pruebas importan de `vitest` porque `bun test` trae ese módulo integrado; el paquete no está instalado.

El flujo de CI en [`.github/workflows/ci.yml`](.github/workflows/ci.yml) ejecuta estos cuatro comandos y escanea secretos con **Gitleaks** en cada PR.

### Pruebas de integración y RLS (requieren `aws amplifygen3 local run`)

```bash
pnpm test:integration
```

Ejecuta las suites en `tests/integration/` (RLS, búsqueda geográfica, organizaciones, postulaciones, horas, certificados, reseñas, reportes, favoritos, perfil, tablero de impacto, resumen semanal y cuotas de IA) contra el PostgreSQL local.

### Pruebas E2E con Playwright (`pnpm test:e2e`)

Las pruebas E2E viven en [`tests/e2e/`](tests/e2e/) (configuración en [`playwright.config.ts`](playwright.config.ts)) y corren fuera de CI para poder apuntar a local, `preview` o `production` mediante `BASE_URL`:

```bash
# Instalar Chromium la primera vez
pnpm exec playwright install chromium

# Flujo completo + smoke público ES/EN contra el stack local (ajusta el puerto según local run)
BASE_URL=http://localhost:3002 pnpm test:e2e

# Smoke público ES/EN contra un entorno desplegado (el flujo mutante se omite fuera de localhost)
BASE_URL=https://social-volunteer.argenh.dev pnpm test:e2e
```

---

## Nota operativa: plan gratuito de Amplify Gen 3 y jobs programados

En el plan gratuito (**Basic**) de **AWS Amplify Gen 3**, si ninguna rama del backend recibe actividad durante **7 días consecutivos** (o si se agotan las BCU-hours mensuales del plan gratuito), el servicio **pausa automáticamente el backend** (conservando todos los datos, pero dejando de responder solicitudes hasta reactivarlo).

Para verificar el estado y reactivar el backend antes de una demo o tras un periodo de inactividad:

```bash
# Consultar estado y consumo mensual (BCU-hours)
aws amplifygen3 app get --app cerca

# Reactivar el backend pausado (se ejecuta en segundo plano hasta volver a READY)
aws amplifygen3 backend resume
```

**Relación con los jobs programados:** en operación normal, las reglas de **EventBridge** (recordatorios cada hora en `/api/jobs/reminders` y **Resumen semanal** los jueves a las 8:00 a. m. COT / `13:00 UTC` en `/api/jobs/digest`) ejercitan el backend periódicamente. Si el backend se encontrara pausado (por ejemplo, tras agotar cuota mensual o desactivar temporalmente las reglas), esos endpoints devolverán error hasta ejecutar `aws amplifygen3 backend resume`.

---

## Evidencias del AWS Agent Toolkit y del hackathon

El registro completo de evidencias técnicas y de uso del **AWS Agent Toolkit** (incluyendo el skill oficial `aws-amplify`) está documentado en [`docs/evidencias/README.md`](docs/evidencias/README.md):

- **Instalación y uso del AWS Agent Toolkit + skill de Amplify:** [`docs/evidencias/01-agent-toolkit.png`](docs/evidencias/01-agent-toolkit.png) · [`docs/evidencias/02-amplify-skill.png`](docs/evidencias/02-amplify-skill.png)
- **Búsqueda con mapa y pines por causa:** [`docs/evidencias/03-busqueda-mapa.png`](docs/evidencias/03-busqueda-mapa.png)
- **Landing Cartel (Noche andina):** [`docs/evidencias/04-landing.png`](docs/evidencias/04-landing.png)
- **Configuración de cuenta y guardrails:** AWS Budget `cerca-mensual-10usd` (alerta al 80 %), acceso a producción en Amazon SES (`social-volunteer.argenh.dev` con DKIM/DMARC), Google OAuth y API key restringida de Amazon Location (`cerca-maps`).

---

## Licencia

[MIT](LICENSE)
