# Una Mano · S3: postulaciones, organizaciones y correos

Fecha: 2026-12-10 · Autor: ArgeNH (con Claude) · Estado: aprobado (2026-12-10)

Parte del spec general `2026-12-09-cerca-design.md` (aprobado). Este documento concreta la semana S3 y lo que cambió en la conversación.

## 1. Intención

Hoy Una Mano es un buscador: puedes encontrar un voluntariado pero no postularte. S3 lo vuelve una herramienta de dos lados, que es lo que más pesa en los criterios de la hackathon ("utilidad e impacto", "uso de AWS").

**Momento del demo que define el alcance (decisión del autor):** el autor registra **una organización suya en vivo**, la aprueba como admin, publica una oportunidad con el formulario, un voluntario se postula y la organización aprueba. Todo eso debe funcionar de punta a punta, con sus correos.

## 2. Objetivos

1. **Registro de organización**: cualquier usuario con sesión llena nombre, NIT/registro legal, web, redes, descripción, ciudad y región. Queda `pending` y como dueño (`org_members.role = owner`).
2. **`/admin`**: el admin ve las organizaciones pendientes con todos sus datos y enlaces, y las aprueba o rechaza con motivo. El dueño ve el estado y el motivo en su panel.
3. **Formulario de oportunidad** (crear y editar), con los mismos campos que ya muestra la ficha:
   - puntual: una sesión (fecha, hora inicio/fin, cupos);
   - recurrente: días de la semana + hora inicio/fin + cupos; al guardar se generan las sesiones de las próximas 8 semanas;
   - ubicación: dirección en texto + **pin puesto a mano en el mapa** (decisión del autor); o "remoto";
   - estados: borrador → publicada → cerrada. Publicar solo si la organización está `verified` (ya lo exige la RLS).
4. **Postulación**: el voluntario se postula a una sesión con mensaje opcional. Estados `pending → approved | rejected`, y `cancelled` por el voluntario. Única por sesión y voluntario. La primera vez confirma mayoría de edad (`profiles.adult_confirmed_at`).
5. **Auto-aprobación**: si la oportunidad tiene `auto_approve`, la postulación entra `approved` mientras haya cupo; sin cupo, queda `pending`.
6. **Panel de la organización** (`/organizacion`): sus oportunidades por estado con cupos ocupados, y las postulaciones con aprobar/rechazar. Nombre y mensaje siempre; **email solo de las aprobadas**.
7. **Mis postulaciones** (voluntario): lista con estado y botón cancelar.
8. **Correos SES**, en el idioma del perfil del destinatario, desde `Una Mano <no-reply@social-volunteer.argenh.dev>`:
   postulación recibida (a la organización), aprobada y rechazada (al voluntario), recordatorio 24 h antes (al aprobado).
9. **Recordatorios**: EventBridge Scheduler llama cada hora a `/api/jobs/reminders` con un secreto en un header.

## 3. No objetivos (en S3)

- Invitar más miembros a una organización: una organización = un dueño.
- Resumen semanal por correo (queda para S5 si sobra tiempo).
- Correo de "tu organización fue verificada": el dueño lo ve en su panel.
- Geocodificar direcciones (la API key de Location solo permite tiles).
- Pantalla para nombrar admins: `is_admin` se marca con una migración de datos para la cuenta del autor.
- Horas, certificados, reseñas, moderación (S4). Pulido visual de `/buscar` (S5).

## 4. Anti-objetivos

- Que una organización vea el email de un voluntario antes de aprobarlo, o postulaciones de otra organización.
- Que una sesión supere sus cupos aprobados (dos postulaciones simultáneas al último cupo).
- Que una organización no verificada publique.
- Que un correo salga dos veces, o que un fallo de SES pierda una postulación.

## 5. Restricciones

- Gen 3 (`amplify.jsonc`, `migrations/`), región us-east-2. Sin realtime ni storage.
- Secretos solo del lado servidor (`aws amplifygen3 var set --secret`), nunca en `NEXT_PUBLIC_*`.
- Patrón del repo: migraciones SQL con RLS y grants por columna; funciones SQL como `search_opportunities`; features en `src/features/<feature>`; i18n en `messages/{es,en}.json`; pruebas de integración en `tests/integration` contra el backend local.
- PR previews apagados: se revisa en local y en `preview` tras el merge.

## 6. Enfoques considerados

| | Enfoque | Trade-off |
|---|---|---|
| **A (elegido)** | Reglas en Postgres: tabla `applications` con RLS + funciones `apply_to_session` y `decide_application` que bloquean la sesión y cuentan cupos; server actions de Next.js las llaman con la sesión del usuario y luego envían el correo. | Más SQL, pero cupos atómicos, reglas que valen aunque se llame la API directo, y sigue el patrón de `search_opportunities`. |
| B | Reglas en TypeScript con el cliente admin (sin RLS). | Fácil de probar, pero carreras en cupos y un bug filtraría emails. |
| C | Como A, pero los correos van a una cola en `email_log` y los envía el job horario. | Reintentos gratis, pero un "te aprobaron" puede tardar una hora: se nota en el demo. |

El autor eligió **A** con correos enviados en el momento y registrados en `email_log`.

## 7. Diseño

### 7.1 Datos (migraciones nuevas)

- `application_status` enum: `pending, approved, rejected, cancelled`.
- `applications (id uuid pk, session_id → opportunity_sessions on delete restrict, volunteer_id text default auth.uid() → auth.user on delete cascade, status, message text check (length ≤ 1000), created_at, applied_at, decided_at; unique (session_id, volunteer_id))`.
- RLS:
  - el voluntario lee sus postulaciones;
  - los miembros de la organización leen las postulaciones de sus oportunidades;
  - **sin grants de insert/update directos**: todo cambio pasa por las funciones.
- `email_log (id, kind text, application_id, cycle timestamptz, recipient text, sent_at; unique (kind, application_id, cycle))`. `cycle` es `applications.applied_at`, que se renueva al reabrir una cancelada, así que un nuevo ciclo vuelve a enviar sus correos (decisión mía): sin grants para `anon`/`authenticated`; solo el servidor (service role).
- Datos del admin (decisión mía): el repo es público, así que el email no va en una migración. Un script `scripts/make-admin.ts <email>` usa el cliente service role y se corre a mano en cada entorno después de que la cuenta exista.
- Una organización por dueño (decisión mía): `unique (owner_user_id)`. `/organizacion` es un solo panel.
- Editar sesiones con postulaciones (decisión mía): una sesión con **cualquier** postulación (de cualquier estado) no se borra (FK `restrict`) ni cambia de fecha, y sus cupos no bajan de las aprobadas. Una oportunidad con postulaciones tampoco se borra: el panel ofrece "Cerrar" en vez de "Borrar". Al editar una recurrente solo se agregan o quitan sesiones sin postulaciones. Cerrar no toca las postulaciones existentes.

### 7.2 Funciones SQL

Todas `security definer` con `search_path` fijo; validan `auth.uid()` dentro.

- `apply_to_session(p_session_id, p_message)` → la postulación:
  exige sesión futura de oportunidad `published` y no `is_sample` de organización `verified` (decisión del autor: las de ejemplo no reciben postulaciones), `adult_confirmed_at` no nulo, y que no sea miembro de la organización. Bloquea la fila de la sesión (`for update`), cuenta aprobadas y decide `approved` (auto-aprobación con cupo) o `pending`. Si ya existe una postulación `cancelled` del mismo voluntario, la reabre en vez de fallar por el `unique` (decisión mía: permite volver a postular tras cancelar). Una `rejected` no se reabre. Devuelve también el email y el idioma de quien debe recibir el correo (el dueño de la organización).
- `decide_application(p_id, p_decision)` → la postulación:
  solo miembros de la organización y solo desde `pending`. Para aprobar, bloquea la sesión y comprueba cupo. Devuelve el email y el idioma del voluntario para el correo.
- `cancel_application(p_id)`: solo el voluntario, desde `pending` o `approved`; libera el cupo.
- `org_applications(p_org_id)` → filas con nombre, mensaje, estado, sesión, y **email solo si `approved`** (lee `auth."user"`).
- `session_spots(p_session_ids uuid[])` → aprobadas por sesión, para mostrar "4/10 cupos" en la ficha y el panel (pública, solo cuenta).
- `admin_decide_organization(p_org_id, p_decision, p_reason)`: exige `profiles.is_admin`; pone `status`, `verified_at` o `rejection_reason`.
- `resubmit_organization(p_org_id, ...)` (decisión mía): solo el dueño y solo si está `rejected`; permite corregir todos los datos, incluidos nombre y NIT, y vuelve a `pending`.

### 7.3 Servidor (Next.js)

- **Server actions** en `src/features/applications/` y `src/features/organizations/`: llaman las funciones con el cliente del usuario y, si salen bien, envían el correo.
- **Cliente service role** (`src/lib/backend/admin.ts`, `server-only`): `createClient(url, { awsCredentialsProvider })`. Se usa para escribir `email_log`, en el job y en `make-admin`. Nunca para decidir reglas. Los destinatarios de los correos en el momento salen de las funciones SQL, no de este cliente.
- **Dependencia nueva**: `nodemailer`. SES se usa por SMTP con un usuario IAM que solo puede enviar desde el remitente (decisión del autor 2026-12-10: el SSR en modo `scoped` no puede llamar la API de SES). El `service_role` usa `defaultChainCredentialsProvider` de `@aws-amplifygen3/auth-js/server`.
- **Destinatario del correo a la organización** (decisión mía): el email de la cuenta del dueño, en el idioma de su perfil.
- **Correo** (`src/lib/email.ts`): SES por SMTP (`APP_SMTP_*`). Antes de enviar inserta en `email_log`; si la fila ya existe, no envía. Si SES falla, registra el error y la acción responde éxito (la postulación ya quedó guardada). En local, sin credenciales de SES, el correo se escribe en consola (decisión mía: evita mandar correos reales a direcciones de prueba).
- **Job** `POST /api/jobs/reminders`: rechaza con 401 sin el header `x-job-secret` correcto (comparación en tiempo constante). Busca postulaciones `approved` con sesión tal que `now < starts_at ≤ now + 24 h` y sin recordatorio registrado, y envía el recordatorio (así un job atrasado o una aprobación de último momento no se lo saltan); `email_log` evita duplicados si el job corre dos veces.
- **Scheduler**: EventBridge Scheduler cada hora pone un evento en el bus por defecto → regla de EventBridge → API destination con el secreto en el header (Scheduler no llama HTTP directo), apuntando al entorno `preview` hasta que exista producción (S5).

### 7.4 Páginas

- `/organizacion/registro`: formulario de organización.
- `/organizacion`: panel (estado de la organización y motivo de rechazo; oportunidades por estado; postulaciones pendientes y aprobadas).
- `/organizacion/oportunidades/nueva` y `/organizacion/oportunidades/[id]`: formulario de oportunidad, con mapa para poner el pin (reutiliza `maplibre-gl` como `OpportunityMap`).
- `/admin`: organizaciones pendientes; 404 si no es admin.
- `/mis-postulaciones`: postulaciones del voluntario.
- Ficha `/voluntariados/[id]`: en oportunidades de ejemplo, en lugar del botón: "Oportunidad de ejemplo, no recibe postulaciones". En las demás, cada sesión muestra cupos disponibles y un botón "Postularme" (pide login; la primera vez, confirmar mayoría de edad; mensaje opcional). Si ya está postulado, muestra el estado.
- Encabezado: enlaces a "Mis postulaciones" y "Mi organización" (o "Registrar organización") con sesión iniciada.

### 7.5 Pruebas

- Integración (`tests/integration/applications.test.ts`, `organizations.test.ts`):
  - auto-aprobación hasta llenar cupos y luego `pending`;
  - una organización no ve postulaciones de otra; el email aparece solo tras aprobar;
  - no se puede aprobar sin cupo; cancelar libera el cupo;
  - organización `pending` no publica; solo admin decide organizaciones;
  - sin mayoría de edad confirmada no se postula;
  - no se puede postular a una oportunidad de ejemplo.
- Unitarias: generación de sesiones recurrentes (8 semanas, zona horaria de Bogotá), idempotencia del envío con `email_log`, rechazo del job sin secreto.

## 8. Entrega

Tres PRs en este orden, cada uno usable por sí solo:

1. **Organizaciones**: registro, `/admin`, panel básico y formulario de oportunidad.
2. **Postulaciones**: tabla y funciones, botón en la ficha, panel con aprobar/rechazar, mis postulaciones.
3. **Correos y recordatorios**: SES, `email_log`, job y Scheduler.

## 9. Lo que queda al constructor

- **Riesgo sin verificar, primer paso del plan**: que el cómputo SSR de Amplify Gen 3 tenga credenciales AWS que el backend acepte como `service_role` y permiso `ses:SendEmail`. Confirmar con la skill `aws-amplify`. Plan B si no: `email_log` se escribe dentro de las funciones SQL, el job llama una función `security definer` protegida por el secreto, y SES se usa por SMTP con las credenciales que ya existen (`SES_SMTP_USERNAME/PASSWORD`).
- Diseño visual de las páginas nuevas: seguir el estilo de la landing y los componentes existentes.
- Nombres de rutas en inglés (`/en/...`) siguiendo el patrón de `routing.ts`.
