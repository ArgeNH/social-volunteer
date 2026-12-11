# Una Mano S3 — Organizaciones, postulaciones y correos · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Al terminar S3, el autor puede, en vivo:

1. registrar su organización;
2. aprobarla en `/admin`;
3. publicar una oportunidad con el formulario;
4. ver cómo un voluntario se postula;
5. aprobarlo.

Cada paso dispara su correo por SES, y el voluntario aprobado recibe un recordatorio 24 h antes de la sesión.

**Architecture:**

- **Reglas en Postgres:**
  - Tabla `applications` con RLS y funciones `security definer` que bloquean la sesión antes de contar cupos.
  - Next.js usa server actions que llaman esas funciones con la sesión del usuario: un cliente del backend en el servidor con el JWT de `getSession()`.
- **Correos:**
  - Salen en el momento por SES (SMTP) y se registran en `email_log`, escrito con un cliente `service_role` (SigV4).
  - Un job horario, `/api/jobs/reminders`, envía los recordatorios. Lo dispara EventBridge Scheduler → bus → regla → API destination.

**Tech Stack:**

- Next.js 16.5, next-intl, Zod 4, Vitest y Amplify Gen 3 (Postgres + Data API), `maplibre-gl`.
- Nueva: `nodemailer` (+ `@types/nodemailer`). SES se usa por SMTP (decisión del autor 2026-12-10): en modo `scoped` el SSR no puede llamar la API de SES, y pasar a `full` expone el rol. El `service_role` sí funciona en `scoped` y usa `defaultChainCredentialsProvider` de `@aws-amplifygen3/auth-js/server`.

**Spec:** `docs/superpowers/specs/2026-12-10-una-mano-s3-postulaciones-design.md` (aprobado). Se apoya en el general `docs/superpowers/specs/2026-12-09-cerca-design.md`.

## Global Constraints

- Siguen vigentes todas las de S1 (`docs/superpowers/plans/2026-12-09-cerca-s1-fundaciones.md`) y S2: región us-east-2, TS estricto, Conventional Commits con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, RLS + políticas + grants en la misma migración, `(select auth.uid())`, migraciones solo con `aws amplifygen3 local migration create`, todo texto en `messages/{es,en}.json`.
- Después de cada migración se aplica con `aws amplifygen3 local migration apply`, `local db lint` debe quedar limpio y se regeneran los tipos con `aws amplifygen3 local gen-types --output-file src/lib/backend/types.ts`.
- **Excepción a S1 aprobada en el spec S3:** se permite `SECURITY DEFINER` **solo** en las funciones que nombra este plan. Cada una:
  - fija `set search_path = public, pg_temp`;
  - valida `(select auth.uid())` o `is_admin` al inicio;
  - ejecuta `revoke execute ... from public, anon` y `grant execute ... to authenticated`, o solo a `service_role` en las del job.
- **Tres PRs, en orden y desde `main`, cada uno con CI verde antes del siguiente:**
  1. `feat/s3-organizaciones`: Tasks 0–6, más el spec y este plan.
  2. `feat/s3-postulaciones`: Tasks 7–9.
  3. `feat/s3-correos`: Tasks 10–13.
- **Despliegue:**
  - Solo a `preview`, con el merge a `main`. Producción no se toca.
  - Nada en AWS se crea sin el "sí" del autor (pasos ⚠️).
- **Zona horaria de la app:** `America/Bogota`. Las sesiones se guardan en UTC (`timestamptz`).
- **Remitente:** `Una Mano <no-reply@social-volunteer.argenh.dev>`. Cada correo va en el idioma del perfil de quien lo recibe (`profiles.locale`, por defecto `es`).
- **Rutas:** sin traducir el slug, como hoy (`localePrefix: 'always'`, sin `pathnames`). Son `/organizacion`, `/organizacion/registro`, `/organizacion/oportunidades/nueva`, `/organizacion/oportunidades/[id]`, `/admin` y `/mis-postulaciones`.
- **Las oportunidades `is_sample` no reciben postulaciones** (decisión del autor). Las bloquean la ficha y la función SQL.
- **Copia exacta, ES / EN:**
  - Aviso de ejemplo: "Oportunidad de ejemplo, no recibe postulaciones" / "Sample opportunity, not accepting applications".

## Review Focus

1. **Dos voluntarios piden el último cupo de una sesión con auto-aprobación al mismo tiempo:** uno queda `approved` y el otro `pending`, nunca dos aprobados. Prueba en Task 7 (`Promise.all` de dos `apply_to_session`).
2. **Doble clic en "Aprobar" o el job corre dos veces:** sale un solo correo. Prueba en Task 10 (idempotencia) y Task 12.
3. **La organización edita una oportunidad que ya tiene postulaciones:** nunca se pierde una postulación. No se puede borrar la sesión, moverla de fecha ni bajar sus cupos por debajo de los aprobados. Prueba en Task 7.
4. **Un usuario sin sesión o sin `adult_confirmed_at` pulsa "Postularme":** va al login o a la confirmación de edad, y no ve un error 500. Prueba en Task 7 (SQL) y Task 8 (acción).
5. **Una sesión que empieza en menos de 24 h cuando se aprueba la postulación,** o un job que corre 10 minutos tarde: el recordatorio sale igual, una sola vez. Prueba en Task 12.

---

## PR 1 · Organizaciones (`feat/s3-organizaciones`)

### Task 0: Permisos del cómputo y credenciales SMTP (⚠️ con el autor)

- [x] **Step 1:** Resuelto con la skill `aws-amplify` el 2026-12-10:
  - en modo `scoped`, la política de sesión de cada despliegue ya incluye `amplifygen3:Connect`, así que el `service_role` desde el SSR funciona sin cambios;
  - SES por API necesitaría una integración `custom` y modo `full`;
  - `SES_SMTP_*` tiene scope `BACKEND` y la app no la lee.

  El autor eligió SMTP con secreto propio.
- [ ] **Step 2: ⚠️ Con el "sí" del autor, usar `aws-mcp` (IAM) para:**
  - crear el usuario `una-mano-app-smtp`, con una política inline que solo permite `ses:SendRawEmail` sobre `arn:aws:ses:us-east-2:<cuenta>:identity/social-volunteer.argenh.dev` y la condición `ses:FromAddress = no-reply@social-volunteer.argenh.dev`;
  - crear su access key y derivar la contraseña SMTP de SigV4 para us-east-2 (algoritmo documentado por SES);
  - guardarlas con `printf %s … | aws amplifygen3 var set APP_SMTP_USERNAME|APP_SMTP_PASSWORD --secret -e preview` (scope `ALL`) y en `.secrets/app-smtp.env`.

  La access key no se guarda en ningún otro lugar.
- [ ] **Step 3: ⚠️ Secreto del job.** Generar 32 bytes aleatorios y guardarlos con `aws amplifygen3 var set --secret JOB_SECRET … -e preview`. Copiarlos en `.secrets/job-secret` (ignorado) para Task 13.
- [ ] **Step 4:** Commit de la evidencia en `docs/evidencias/README.md`, fila "Correo de la app por SMTP (usuario IAM solo-envío)": `docs(evidencias): app SMTP sender and job secret`. La prueba real queda en Task 2 Step 6.

### Task 1: Organizaciones en SQL (dueño único, alta atómica, decisión del admin, reenvío)

**Files:**
- Create: `migrations/<ts>_organizations_registration.sql` (`--description "organizations registration and review"`)
- Modify: `src/lib/backend/types.ts` (regenerado), y todo insert en `org_members` dentro de `tests/` y `scripts/seed/`, que ahora chocaría con el trigger. Hoy solo es `createOrg` en `tests/integration/rls.test.ts` (verificar con `grep -rn org_members tests scripts seed`). Las pruebas de Task 7 y siguientes tampoco insertan en `org_members`.
- Test: `tests/integration/organizations.test.ts`

**Interfaces:**
- Consumes: `organizations`, `org_members`, `profiles.is_admin` (S1); `anon`, `newUser` y `adminSql` de `tests/integration/helpers.ts`.
- Produces:
  - `unique (owner_user_id)` en `organizations`.
  - Trigger `after insert on organizations`: inserta `org_members(org_id, owner_user_id, 'owner')`, **salvo si `owner_user_id` es nulo** (las organizaciones de ejemplo). Es una función `security definer` `public.add_organization_owner()`.
  - `revoke insert on org_members from authenticated`: la única vía es el trigger.
  - `public.admin_decide_organization(p_org_id uuid, p_decision public.org_status, p_reason text default null) returns void`:
    - Exige `is_admin` y que `p_decision` sea `verified` o `rejected`. Con `rejected`, el motivo es obligatorio y no puede estar vacío.
    - Con `verified` pone `verified_at = now()` y `rejection_reason = null`.
  - `public.resubmit_organization(p_org_id uuid, p_name text, p_legal_id text, p_website text, p_socials jsonb, p_description text, p_city text, p_region text) returns void`: solo el dueño y solo desde `rejected`. Escribe los datos, vuelve a `pending` y limpia `rejection_reason`.
  - `public.pending_organizations() returns setof public.organizations`: exige `is_admin`.

- [ ] **Step 1: Escribir las pruebas** en `tests/integration/organizations.test.ts`:
  - `registering an organization makes the caller its owner member`: con un insert en `organizations`, `org_members` tiene la fila `owner`.
  - `a user cannot own two organizations`: el segundo insert da error `23505`.
  - `only admins decide organizations`:
    - el dueño llama `admin_decide_organization` y recibe error;
    - el admin, marcado con `adminSql("update profiles set is_admin = true where user_id = '…'")`, aprueba → `status = 'verified'` y `verified_at` no nulo.
  - `rejecting requires a reason`: con `p_reason: ''` da error.
  - `an owner can resubmit only a rejected organization`:
    - desde `pending` da error;
    - desde `rejected` cambia el nombre y vuelve a `pending` sin motivo.
  - `pending_organizations is empty for non-admins` (error o `[]`).
  - Las pruebas de `rls.test.ts` siguen pasando con el `createOrg` modificado.
- [ ] **Step 2:** `pnpm test:integration -- organizations` → FAIL (no existen las funciones).
- [ ] **Step 3:** Escribir la migración con *Produces*, aplicarla, correr el lint y regenerar los tipos.
- [ ] **Step 4:** `pnpm test:integration` → PASS (todas, incluidas S1 y S2).
- [ ] **Step 5: Commit** `feat(db): organization registration, admin review and resubmission`.

### Task 2: Clientes del backend en el servidor y script `make-admin`

**Files:**
- Modify: `src/lib/backend/server.ts`
- Create: `src/lib/backend/admin.ts`, `scripts/make-admin.ts`
- Modify: `package.json` (dependencias `nodemailer` y `@types/nodemailer`; script `"make-admin": "tsx scripts/make-admin.ts"`)

**Interfaces:**
- Produces:
  - En `server.ts`: `userBackend(locale: Locale): Promise<BackendClient | null>`. Es el cliente con `webTokenProvider` que devuelve el `access_token` de `createServerAuth(...).getSession()`. Si no hay sesión, devuelve `null`.
  - En `admin.ts` (`server-only`): `adminBackend(): BackendClient`, que llama `createClient<Database>(AMPLIFY_BACKEND_URL, { awsCredentialsProvider: defaultChainCredentialsProvider('adminBackend') })` y se memoiza.
  - Script: `pnpm make-admin <email>` (con `AMPLIFY_BACKEND_URL` del entorno elegido y `AWS_PROFILE=volunteer`).
    - **No importa `admin.ts`**: `server-only` falla bajo `tsx`. Arma su propio cliente igual al de `admin.ts`.
    - Busca el id con `createServerAdmin({ baseUrl: <url>/auth }).listUsers(...)` filtrando por email (la Data API no expone `auth."user"`).
    - Hace `update profiles set is_admin = true` con `.select()`. Si actualiza 0 filas (el autor aún no entró en ese entorno), imprime `entra una vez a la app y vuelve a correrlo` y sale con código 1.
    - Imprime `ok` solo si actualizó 1 fila.

- [ ] **Step 1:** Implementar las piezas de *Produces*.
- [ ] **Step 2:** Verificar `userBackend` con una prueba de integración en `tests/integration/server-backend.test.ts`: con el cookie de un `newUser` simulado, `userBackend` lee el perfil propio.
  - Si simular `cookies()` de Next resulta caro, verificarlo a mano en local leyendo `/es/organizacion` con sesión (Task 3) y anotarlo en el commit.
- [ ] **Step 3:** `pnpm make-admin <email local del autor>` en local → `ok`. `adminSql("select is_admin from profiles ...")` → `t`.
- [ ] **Step 4:** Agregar `GET /api/jobs/ping` en `src/app/api/jobs/ping/route.ts`, que lee `process.env.JOB_SECRET` directo porque `parseServerEnv` llega en Task 10.
  - Sin el header `x-job-secret` correcto responde `401`.
  - Con él, cuenta `profiles` con `adminBackend()` y envía por SMTP (`nodemailer`, `email-smtp.us-east-2.amazonaws.com:587`, `APP_SMTP_*`) a `success@simulator.amazonses.com` (el simulador de SES, sin buzón real). Responde `200 { profiles: <count>, ses: 'ok' | <error> }`.
  - Task 12 la borra.
- [ ] **Step 5: Commit** `feat(backend): user-scoped server client, service client and make-admin`.
- [ ] **Step 6 (tras el merge de PR 1):** `curl -H "x-job-secret: $(cat .secrets/job-secret)" https://preview.social-volunteer.argenh.dev/api/jobs/ping` debe dar `200` con un número y `ses: 'ok'`.
  - Con `401` o `403` del backend, o con un error de credenciales, se aplica el **plan B** del spec, y Task 10 y Task 12 se reescriben antes de empezar PR 3:
    - si falla `profiles`: `email_log` se escribe dentro de las funciones SQL y el job llama una función `security definer` protegida por el secreto;
    - si falla `ses`: revisar la política IAM y las credenciales SMTP de Task 0.
  - Avisar al autor del resultado.

### Task 3: Registro de organización y panel básico

**Files:**
- Create: `src/features/organizations/actions.ts`, `src/features/organizations/organization-form.tsx`, `src/features/organizations/schema.ts`, `src/app/[locale]/organizacion/page.tsx`, `src/app/[locale]/organizacion/registro/page.tsx`
- Modify: `messages/es.json`, `messages/en.json` (namespace `organization`), `src/components/site-header.tsx`
- Test: `src/features/organizations/schema.test.ts`

**Interfaces:**
- Consumes: `userBackend` (Task 2), `resubmit_organization` (Task 1).
- Produces:
  - `organizationSchema`, en Zod: `name` de 3–120; `legal_id` de 5–30 con `/^[0-9A-Za-z.\-]+$/`; `website` URL `https://` opcional; `socials` como `{ instagram?, facebook?, x? }`, cada uno URL `https://`; `description` de 30–2000; `city` y `region` de 2–80.
  - `registerOrganization(prev, formData): Promise<FormState>` y `resubmitOrganization(prev, formData): Promise<FormState>`, server actions para `useActionState`.
    - `type FormState = { ok: boolean; errors?: Record<string, string> }`.
    - Si la validación pasa, redirigen a `/organizacion`.
  - `getMyOrganization(client): Promise<Tables<'organizations'> | null>`.
- Comportamiento de las páginas:
  - Sin sesión, `/organizacion` redirige a `/ingresar`.
  - Sin organización, muestra una llamada a registrarla.
  - Con organización, muestra el estado (`pending`/`verified`/`rejected`) y el motivo. Si está `rejected`, muestra el formulario precargado para reenviarla.
  - La lista de oportunidades llega en Task 6 y las postulaciones en Task 9.
  - El encabezado muestra, con sesión, "Mi organización" o "Registrar organización".

- [ ] **Step 1: Pruebas de `schema.test.ts`:**
  - `accepts a complete organization`;
  - `rejects a website without https`;
  - `rejects a short description` (29 caracteres);
  - `trims and drops empty optional socials`.
- [ ] **Step 2:** `pnpm test -- organizations` → FAIL.
- [ ] **Step 3:** Implementar el schema, las acciones, el formulario y las páginas. Los textos van en `messages`, y la prueba de paridad de `src/i18n/messages.test.ts` los cubre.
- [ ] **Step 4:** `pnpm test`, `pnpm typecheck` y `pnpm lint` → PASS. A mano en local (`aws amplifygen3 local run`): registrarse, registrar la organización y ver "pendiente".
- [ ] **Step 5: Commit** `feat(organizations): registration form and owner panel`.

### Task 4: `/admin`

**Files:**
- Create: `src/app/[locale]/admin/page.tsx`, `src/features/admin/actions.ts`, `src/features/admin/review-card.tsx`
- Modify: `messages/*.json` (namespace `admin`)

**Interfaces:**
- Consumes: `pending_organizations`, `admin_decide_organization` (Task 1); `userBackend` (Task 2).
- Produces: `decideOrganization(orgId: string, decision: 'verified' | 'rejected', reason?: string): Promise<{ ok: boolean }>`, una server action que llama `revalidatePath`.
- Comportamiento:
  - Si quien entra no es admin, la página responde con `notFound()`, leyendo `profiles.is_admin` con el cliente del usuario.
  - Cada organización pendiente muestra todos sus datos, con los enlaces de web y redes (`rel="noopener noreferrer"`), y dos botones: "Aprobar" y "Rechazar". "Rechazar" pide un motivo obligatorio.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** A mano en local:
  - un usuario no admin ve 404;
  - el admin (Task 2 Step 3) rechaza con motivo, el dueño lo ve en `/organizacion` y reenvía;
  - el admin aprueba y el dueño ve "verificada".
- [ ] **Step 3:** `pnpm typecheck && pnpm lint` → PASS.
- [ ] **Step 4: Commit** `feat(admin): review pending organizations`.

### Task 5: Generar sesiones desde el formulario

**Files:**
- Create: `src/features/opportunities/sessions.ts`
- Test: `src/features/opportunities/sessions.test.ts`

**Interfaces:**
- Produces:
  - `type SessionInput = { startsAt: string; endsAt: string; spots: number }` (ISO UTC).
  - `type Schedule = { type: 'one_off'; date: string; start: string; end: string; spots: number } | { type: 'recurring'; weekdays: number[]; start: string; end: string; spots: number }`:
    - `date` es `YYYY-MM-DD`;
    - `start` y `end` son `HH:mm` en `America/Bogota`;
    - `weekdays` va de 0 (domingo) a 6.
  - `buildSessions(schedule: Schedule, now: Date): SessionInput[]`:
    - para `one_off`, una sesión;
    - para `recurring`, cada día de `weekdays` entre mañana y `now + 56 días`, ordenadas;
    - solo sesiones futuras;
    - si `end <= start` lanza `RangeError`.
  - `recurrenceText(schedule, locale): string`, por ejemplo "Sábados, 9:00–12:00" o "Saturdays, 9:00–12:00", para `opportunities.recurrence_text`.

Bogotá es UTC−5 todo el año (sin horario de verano): la conversión es `+05:00`. `shortcut:` va comentado en el código.

- [ ] **Step 1: Pruebas:**
  - `one_off 2026-12-27 09:00–12:00` → `[{ startsAt: '2026-12-27T14:00:00.000Z', endsAt: '2026-12-27T17:00:00.000Z', spots }]`;
  - `recurring saturdays from a Thursday` → 8 sesiones, la primera el sábado siguiente;
  - `recurring two weekdays` → 16;
  - `end before start throws`;
  - `recurrenceText for saturdays in es and en`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3: Commit** `feat(opportunities): build sessions from a schedule`.

### Task 6: Formulario de oportunidad con pin en el mapa

**Files:**
- Create: `src/features/opportunities/opportunity-form.tsx`, `src/features/opportunities/location-picker.tsx`, `src/features/opportunities/actions.ts`, `src/features/opportunities/schema.ts`, `src/app/[locale]/organizacion/oportunidades/nueva/page.tsx`, `src/app/[locale]/organizacion/oportunidades/[id]/page.tsx`
- Modify: `src/app/[locale]/organizacion/page.tsx` (lista por estado), `messages/*.json` (namespace `opportunityForm`)
- Test: `src/features/opportunities/schema.test.ts`

**Interfaces:**
- Consumes: `buildSessions`, `recurrenceText` y `Schedule` (Task 5); `CAUSES` (`src/lib/causes.ts`); `userBackend`; la inicialización de MapLibre de `src/features/search/opportunity-map.tsx` (estilo de Location, `setWorkerUrl` y `REGION`).
- Produces:
  - `opportunitySchema`, en Zod, con los campos de `opportunities` que la ficha ya muestra: `title`, `description`, `cause`, `is_remote`, `address`, `city`, `region`, `lat`, `lng`, `duration_hours`, `min_age` (≥ 18), `skills`, `languages`, `includes`, `contact` y `auto_approve`, más `schedule: Schedule`.
    - Si `is_remote = false`, `lat` y `lng` son obligatorios.
  - `LocationPicker({ value, onChange }: { value: { lat: number; lng: number } | null; onChange(v: { lat: number; lng: number }): void })`:
    - un clic pone o mueve el pin;
    - centra en Bogotá (`4.6097, -74.0817`) si no hay valor;
    - para accesibilidad, también tiene inputs numéricos de lat y lng.
  - `saveOpportunity(prev, formData): Promise<FormState>`:
    - inserta o actualiza la oportunidad, con `recurrence_text` y `schedule_type` derivados;
    - al crear, inserta las sesiones de `buildSessions`;
    - al editar, borra solo las sesiones futuras sin postulaciones y agrega las nuevas que no coincidan en `starts_at`.
  - `setOpportunityStatus(id: string, status: 'draft' | 'published' | 'closed'): Promise<FormState>`. Si la organización no está verificada, la RLS rechaza `published`, y se muestra el mensaje "Tu organización aún no está verificada".
- Panel: oportunidades agrupadas por estado, con la próxima sesión y los botones "Editar", "Publicar" y "Cerrar".

- [ ] **Step 1: Pruebas de `schema.test.ts`:**
  - `onsite requires a pin`;
  - `remote ignores the pin`;
  - `min_age below 18 is rejected`;
  - `parses a recurring schedule from form data` (`weekdays=6&weekdays=0`).
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** A mano en local:
  - con una organización `pending`, crear un borrador recurrente con pin; al publicar aparece el mensaje de no verificada;
  - aprobarla en `/admin`, publicar y verla en `/buscar` y en su ficha con 8 sesiones.
- [ ] **Step 4:** `pnpm test && pnpm typecheck && pnpm lint && pnpm test:integration` → PASS.
- [ ] **Step 5: Commit** `feat(opportunities): create and edit opportunities with a map pin`.
- [ ] **Step 6: PR 1.** Usar `git push -u origin feat/s3-organizaciones` y `gh pr create`. El cuerpo tiene el checklist de Tasks 0–6 y termina con `🤖 Generated with [Claude Code](https://claude.com/claude-code)`. Tras el merge, en `preview`, correr `pnpm make-admin` con el email del autor.

---

## PR 2 · Postulaciones (`feat/s3-postulaciones`, desde `main` tras el merge de PR 1)

### Task 7: Postulaciones en SQL

**Files:**
- Create: `migrations/<ts>_applications.sql` (`--description "applications with spots and auto approval"`)
- Modify: `src/lib/backend/types.ts`
- Test: `tests/integration/applications.test.ts`

**Interfaces:**
- Produces:
  - `public.application_status` enum: `pending`, `approved`, `rejected`, `cancelled`.
  - Tabla `public.applications`:

    | Columna | Definición |
    |---|---|
    | `id` | `uuid pk default gen_random_uuid()` |
    | `session_id` | `uuid not null references opportunity_sessions on delete restrict` |
    | `volunteer_id` | `text not null default auth.uid() references auth."user"(id) on delete cascade` |
    | `status` | `application_status not null` |
    | `message` | `text check (char_length(message) <= 1000)` |
    | `created_at` | `timestamptz not null default now()` |
    | `applied_at` | `timestamptz not null default now()` |
    | `decided_at` | `timestamptz` |

    Lleva `unique (session_id, volunteer_id)` e índices en `session_id` y `volunteer_id`.
  - RLS de `select`:
    - `volunteer_id = (select auth.uid())`;
    - o la sesión pertenece a una oportunidad de una organización de la que soy miembro.

    Grant de `select` a `authenticated`, **sin** grants de insert, update ni delete.
  - Trigger `before update` en `opportunity_sessions`: si la sesión tiene postulaciones, rechaza el cambio de `starts_at` o `ends_at` y rechaza `spots_total` menor que las aprobadas. El borrado ya lo impide `restrict`.
  - Funciones `security definer`:
    - `apply_to_session(p_session_id uuid, p_message text default null) returns table (application_id uuid, status application_status)`.
      - **Rechaza** si:
        - no hay `auth.uid()`;
        - la sesión ya empezó;
        - la oportunidad no está `published`, es `is_sample` o su organización no está `verified`;
        - `profiles.adult_confirmed_at` es nulo, con el código `P0001` y el mensaje `adult_required`;
        - quien llama es miembro de la organización;
        - ya existe una postulación `pending`, `approved` o `rejected` para esa sesión.
      - Hace `select … for update` sobre la sesión. Si existe una postulación `cancelled`, la reabre poniendo `applied_at = now()` y `decided_at = null`.
      - Queda `approved` si `auto_approve` y las aprobadas son menos que `spots_total`; si no, `pending`.
    - `decide_application(p_id uuid, p_decision application_status) returns application_status`. Solo miembros, solo desde `pending` y solo hacia `approved` o `rejected`. Aprobar bloquea la sesión y exige cupo (mensaje `no_spots`).
    - `application_recipients(p_application_id uuid) returns table (applied_at timestamptz, owner_email text, owner_locale text, volunteer_email text, volunteer_locale text, volunteer_name text, opportunity_id uuid, opportunity_title text, org_name text, starts_at timestamptz)`: `security definer` con `execute` **solo** para `service_role` (corrección de la revisión de Task 7: ningún email de otra persona sale por una RPC que el navegador puede llamar).
    - `cancel_application(p_id uuid) returns void`: solo el voluntario, desde `pending` o `approved`.
    - `org_applications(p_org_id uuid) returns table (id uuid, status application_status, message text, applied_at timestamptz, session_id uuid, starts_at timestamptz, opportunity_id uuid, opportunity_title text, volunteer_name text, volunteer_email text)`. Solo miembros. `volunteer_email` es `null` salvo `approved`; `volunteer_name` sale de `profiles.display_name` o de `auth."user".name`.
    - `session_spots(p_session_ids uuid[]) returns table (session_id uuid, approved bigint)`, para `anon` y `authenticated`. Es `security definer` porque `anon` no ve `applications` y solo devuelve conteos.
    - `my_applications() returns table (id uuid, status application_status, applied_at timestamptz, starts_at timestamptz, ends_at timestamptz, opportunity_id uuid, opportunity_title text, org_name text)`.

- [ ] **Step 1: Pruebas** en `tests/integration/applications.test.ts`. El *setup* crea con `adminSql` una organización verificada con su dueño y una oportunidad publicada con una sesión de 2 cupos y `auto_approve`.
  - `auto approves until the session is full, then leaves pending`: 3 voluntarios → `approved`, `approved`, `pending`.
  - `concurrent applications never exceed spots` (Review Focus 1): sesión de 1 cupo y `Promise.all` de 2 → exactamente un `approved`.
  - `requires adult confirmation`: sin `adult_confirmed_at` → error con `adult_required`.
  - `rejects sample, draft, past and own-organization sessions`.
  - `owner sees name and message, email only after approval`: con `org_applications`, `volunteer_email` es `null` en `pending` y es el email en `approved`.
  - `another organization sees nothing`: `org_applications` de otra organización → error o `[]`, y `select` de `applications` → `[]`.
  - `cannot approve without spots` → `no_spots`.
  - `cancelling frees the spot and allows re-applying`: `applied_at` cambia y el estado vuelve a calcularse.
  - `a rejected volunteer cannot re-apply`.
  - `sessions with applications cannot be deleted, moved or shrunk below approved` (Review Focus 3).
  - `session_spots counts approved only, for anon`.
  - `application_recipients is denied to authenticated and returns owner and volunteer email and locale to service_role`.
- [ ] **Step 2:** `pnpm test:integration -- applications` → FAIL.
- [ ] **Step 3:** Escribir la migración, aplicarla, correr el lint y regenerar los tipos.
- [ ] **Step 4:** `pnpm test:integration` → PASS (todas).
- [ ] **Step 5: Commit** `feat(db): applications with spots, auto approval and privacy`.

### Task 8: Postularse desde la ficha

**Files:**
- Create: `src/features/applications/actions.ts`, `src/features/applications/apply-button.tsx`, `src/features/applications/errors.ts`
- Modify: `src/app/[locale]/voluntariados/[id]/page.tsx`, `src/features/opportunities/get-opportunity.ts` (cupos con `session_spots`), `messages/*.json` (namespace `apply`)
- Test: `src/features/applications/errors.test.ts`, `src/features/opportunities/get-opportunity.test.ts`

**Interfaces:**
- Consumes: `apply_to_session`, `cancel_application`, `session_spots` (Task 7); `userBackend`.
- Produces:
  - `applyToSession(sessionId: string, message: string, confirmAdult: boolean): Promise<ApplyResult>`, donde `type ApplyResult = { ok: true; status: 'approved' | 'pending' } | { ok: false; error: ApplyErrorKey }`.
    - Sin sesión → `{ ok: false, error: 'login' }`.
    - Con `confirmAdult`, antes de llamar escribe `profiles.adult_confirmed_at = now()` si es nulo.
    - **Task 11 le agrega el correo.**
  - `cancelApplication(id: string): Promise<{ ok: boolean }>`.
  - `type ApplyErrorKey = 'login' | 'adult_required' | 'no_spots' | 'closed' | 'already' | 'unknown'` y `applyErrorKey(e: { code?: string; message?: string }): ApplyErrorKey`, que mapea los mensajes de Task 7.
  - `OpportunityDetail.sessions[]` gana `spots_left: number`.
- UI de la ficha, por sesión:
  - "N cupos" y el botón "Postularme", que abre un diálogo nativo (`<dialog>`) con el mensaje opcional y, la primera vez, la casilla obligatoria "Confirmo que soy mayor de 18 años";
  - si ya está postulado, el estado y "Cancelar";
  - sin sesión, un enlace a `/ingresar?next=…`;
  - con `is_sample`, en lugar del botón, el texto exacto de Global Constraints.

- [ ] **Step 1: Pruebas:**
  - `applyErrorKey maps adult_required, no_spots and unique violations`;
  - en `get-opportunity.test.ts`, `computes spots_left from session_spots`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** A mano en local (Review Focus 4):
  - sin sesión aparece el enlace al login;
  - la primera postulación pide la casilla de edad;
  - una oportunidad de ejemplo muestra el aviso;
  - con auto-aprobación el estado queda "Aprobada".
- [ ] **Step 4:** `pnpm test && pnpm typecheck && pnpm lint` → PASS.
- [ ] **Step 5: Commit** `feat(applications): apply from the opportunity page`.

### Task 9: Postulaciones en el panel y "Mis postulaciones"

**Files:**
- Create: `src/features/applications/org-applications.tsx`, `src/features/applications/my-applications.tsx`, `src/app/[locale]/mis-postulaciones/page.tsx`
- Modify: `src/app/[locale]/organizacion/page.tsx`, `src/features/applications/actions.ts`, `src/components/site-header.tsx`, `messages/*.json`

**Interfaces:**
- Consumes: `org_applications`, `my_applications`, `decide_application` (Task 7).
- Produces: `decideApplication(id: string, decision: 'approved' | 'rejected'): Promise<{ ok: boolean; error?: 'no_spots' | 'unknown' }>`. **Task 11 le agrega el correo.**
- UI:
  - El panel muestra "Pendientes" con "Aprobar" y "Rechazar" (los botones se deshabilitan mientras corre la acción), y "Aprobadas" con el email del voluntario.
  - `/mis-postulaciones` muestra la oportunidad, la fecha, el estado y "Cancelar" en `pending` y `approved`.
  - El encabezado gana el enlace "Mis postulaciones".

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** A mano en local, con dos navegadores (organización y voluntario):
  - el voluntario se postula a una oportunidad sin auto-aprobación;
  - la organización ve el nombre y el mensaje, sin email, y aprueba;
  - el email aparece;
  - el voluntario ve "Aprobada" y cancela, y el cupo vuelve.
- [ ] **Step 3:** `pnpm test && pnpm typecheck && pnpm lint && pnpm test:integration` → PASS.
- [ ] **Step 4: Commit** `feat(applications): organization review and my applications`.
- [ ] **Step 5: PR 2**, como en Task 6 Step 6.

---

## PR 3 · Correos y recordatorios (`feat/s3-correos`, desde `main` tras el merge de PR 2)

### Task 10: `email_log` y envío por SES

**Files:**
- Create: `migrations/<ts>_email_log.sql` (`--description "email log for idempotent sends"`), `src/lib/email.ts`, `src/lib/email-templates.ts`
- Modify: `src/lib/env.ts` (`parseServerEnv`), `messages/*.json` (namespace `email`)
- Test: `src/lib/email.test.ts`, `src/lib/email-templates.test.ts`

**Interfaces:**
- Produces:
  - Tabla `public.email_log`:

    | Columna | Definición |
    |---|---|
    | `id` | `bigint generated always as identity pk` |
    | `kind` | `text not null check (kind in ('received','approved','rejected','reminder'))` |
    | `application_id` | `uuid not null references applications on delete cascade` |
    | `cycle` | `timestamptz not null` |
    | `recipient` | `text not null` |
    | `sent_at` | `timestamptz` |
    | `error` | `text` |

    Lleva `unique (kind, application_id, cycle)`, RLS activada, sin políticas y sin grants a `anon` ni `authenticated`: solo `service_role`.
  - `parseServerEnv(src)` → `{ EMAIL_FROM: string; EMAIL_TRANSPORT: 'smtp' | 'log'; APP_SMTP_USERNAME?: string; APP_SMTP_PASSWORD?: string; JOB_SECRET: string }` (las credenciales SMTP son obligatorias si `EMAIL_TRANSPORT = 'smtp'`). `EMAIL_TRANSPORT` vale `log` por defecto en local y `smtp` en la nube. El envío usa `nodemailer` contra `email-smtp.us-east-2.amazonaws.com:587` (STARTTLS).
  - `type EmailKind = 'received' | 'approved' | 'rejected' | 'reminder'`.
  - `sendApplicationEmail(input: { kind: EmailKind; applicationId: string; cycle: string; to: string; locale: Locale; vars: EmailVars }, deps?: { db?: BackendClient; send?: (msg: { to: string; subject: string; text: string; html: string }) => Promise<void> }): Promise<'sent' | 'duplicate' | 'failed'>`:
    1. inserta en `email_log`; un `23505` → `'duplicate'`, sin enviar;
    2. envía;
    3. pone `sent_at` o `error`.

    Nunca lanza.
  - `type EmailVars = { opportunityTitle: string; orgName: string; startsAt: string; volunteerName?: string; url: string }`.
  - `renderEmail(kind, locale, vars): { subject: string; text: string; html: string }`, con los textos de `messages` y la fecha en `America/Bogota`.

- [ ] **Step 1: Pruebas** con `deps` falsos:
  - `sends once and marks sent`;
  - `second call with same kind, application and cycle returns duplicate and does not send` (Review Focus 2);
  - `a new cycle sends again`;
  - `a SES failure returns failed, records the error and does not throw`;
  - `renderEmail` en `es` y `en` contiene el título y la fecha local (`27 de diciembre` / `December 27`).
- [ ] **Step 2:** FAIL → migración e implementación → PASS.
- [ ] **Step 3: Commit** `feat(email): idempotent application emails through SES`.

### Task 11: Correos en las acciones

**Files:**
- Modify: `src/features/applications/actions.ts`

**Interfaces:**
- Consumes: `sendApplicationEmail` (Task 10); `application_recipients` (Task 7), llamada con `adminBackend()` después de la RPC.
- Comportamiento:
  - `applyToSession`:
    - `pending` → `received` al dueño;
    - `approved` (auto-aprobación) → `received` al dueño y `approved` al voluntario. El email y el idioma del voluntario son los de la sesión del usuario y su perfil.
  - `decideApplication` → `approved` o `rejected` al voluntario.
  - `cycle` es el `applied_at` de la postulación.
  - Un fallo de correo no cambia el resultado de la acción.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** A mano en local con `EMAIL_TRANSPORT=log`: el flujo de Task 9 imprime en consola los correos esperados, una sola vez aunque se haga doble clic en "Aprobar".
- [ ] **Step 3: Commit** `feat(applications): notify organizations and volunteers by email`.

### Task 12: Job de recordatorios

**Files:**
- Delete: `src/app/api/jobs/ping/route.ts`
- Create: `src/app/api/jobs/reminders/route.ts`, `src/features/applications/reminders.ts`, `migrations/<ts>_due_reminders.sql` (`--description "due reminders"`)
- Test: `src/features/applications/reminders.test.ts`

**Interfaces:**
- Produces:
  - `public.due_reminders() returns table (application_id uuid, cycle timestamptz, email text, locale text, opportunity_title text, org_name text, starts_at timestamptz, opportunity_id uuid)`:
    - devuelve las postulaciones `approved` con `now() < starts_at <= now() + interval '24 hours'` y sin fila `reminder` en `email_log` para su `cycle`;
    - es `security definer`, con `grant execute` **solo** a `service_role`.
  - `runReminders(deps: { db: BackendClient; send: typeof sendApplicationEmail }): Promise<{ sent: number; failed: number }>`.
  - `POST /api/jobs/reminders`:
    - `401` si el header `x-job-secret` no coincide con `JOB_SECRET` (usa `crypto.timingSafeEqual` sobre los buffers y compara antes los largos);
    - si coincide, `200` con `{ sent, failed }`.

- [ ] **Step 1: Pruebas:**
  - `runReminders sends one per due application`;
  - `a second run sends nothing` (Review Focus 2 y 5), donde el `send` falso responde `duplicate`;
  - `route rejects a missing or wrong secret with 401` (se importa el handler y se llama con `new Request(...)`).
- [ ] **Step 2:** Prueba de integración en `tests/integration/applications.test.ts`: `due_reminders includes a session starting in 2 hours and one in 23.5 hours, not one in 25 hours or past ones` (Review Focus 5).
- [ ] **Step 3:** FAIL → implementar → PASS.
- [ ] **Step 4: Commit** `feat(jobs): hourly reminder job`.

### Task 13: Secretos, Scheduler y evidencia (⚠️ con el autor)

- [ ] **Step 1: ⚠️ Con el "sí" del autor, configurar en `preview` `EMAIL_FROM` y `EMAIL_TRANSPORT=smtp`.** `JOB_SECRET` ya existe desde Task 0.
- [ ] **Step 2: ⚠️ Con `aws-mcp`, en us-east-2 y con el "sí" del autor, crear:**
  - una conexión de EventBridge `una-mano-jobs`, con autorización `API_KEY`, header `x-job-secret` y el valor del secreto;
  - una API destination `una-mano-reminders` (`POST https://preview.social-volunteer.argenh.dev/api/jobs/reminders`, 1 invocación por segundo);
  - una regla en el bus `default` con el patrón `{"source":["una-mano.scheduler"],"detail-type":["reminders"]}` y destino la API destination, con su rol de invocación;
  - un schedule de EventBridge Scheduler `una-mano-reminders-hourly` (`rate(1 hour)`) con el destino plantilla `events:PutEvents`, que envía ese `source` y `detail-type` al bus `default` con su rol.

  Antes, cargar la skill de mensajería de AWS (`aws-messaging-and-streaming`) para los permisos exactos.
- [ ] **Step 3: Prueba en `preview`:**
  - el autor se postula, con su segunda cuenta, a una sesión de su organización que empieza en menos de 24 h, y la aprueba;
  - llegan "recibida" y "aprobada";
  - tras la siguiente hora en punto llega el recordatorio, una sola vez.

  Comprobar en `email_log`.
- [ ] **Step 4: Evidencia y cierre:**
  - agregar a `docs/evidencias/README.md` la fila "Postulaciones con correos SES y recordatorios por Scheduler" con la fecha y una captura `05-postulaciones.png` del panel;
  - preguntar al autor si conserva los recursos (cuestan centavos al mes) o los limpia;
  - hacer commit de la evidencia y abrir el **PR 3**.
