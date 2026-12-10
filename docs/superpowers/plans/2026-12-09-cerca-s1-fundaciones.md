# Cerca S1 — Fundaciones (9–15 dic) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Al terminar S1, una app Next.js en Amplify Gen 3 está viva en `preview`, en tu subdominio. Tiene login con email y Google, perfiles, el modelo base de organizaciones y oportunidades con RLS, datos semilla de Bogotá, UI bilingüe base, y la cadena de calidad completa: lint, hooks, commits y CI.

**Architecture:** Un solo proyecto Next.js 16 (App Router) en la raíz del repo, con el backend Gen 3 (`amplify.jsonc`, `migrations/`) al lado. El navegador habla con el backend mediante `@aws-amplifygen3/backend-client-js` (publishable key + RLS) y el servidor lee la sesión con `createServerAuth` (sesión en cookie, `sessionStore: 'cookie'`). Las tablas de S3/S4 (postulaciones, horas, reseñas…) **no** se crean aquí, sino en el plan de su semana.

**Tech Stack:** TypeScript (latest), Next.js ≥ 16.2, React 19, pnpm, Tailwind CSS, next-intl, Zod, Vitest, ESLint (typescript-eslint strict-type-checked) + Prettier, Lefthook, commitlint, GitHub Actions, AWS Amplify Gen 3 (`aws amplifygen3`), Postgres gestionado.

**Spec:** `docs/superpowers/specs/2026-12-09-cerca-design.md`

## Global Constraints

- Región AWS **us-east-2**, perfil CLI `volunteer` (en `docs/aws-local.md`, ignorado por git). Nada regional fuera de us-east-2.
- Node ≥ 22.12. Next.js ≥ 16.2. TypeScript con `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. `any` prohibido.
- Conventional Commits. Cada mensaje termina con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` cuando Claude escribe el commit.
- Una rama por tarea → PR a `main`. `main` solo se mergea con CI verde.
- **`aws amplifygen3 deploy -e production` nunca sin confirmación explícita del autor.** S1 despliega solo a `preview`.
- Secretos solo en `.secrets/` (local, ignorado) y `aws amplifygen3 var set --secret`. Nunca en `NEXT_PUBLIC_*` ni en el repo.
- Toda tabla nueva va en `public` con `enable row level security`, sus políticas y sus `grant` en la **misma** migración. Las columnas de dueño son `text default auth.uid()`. En las políticas se escribe `(select auth.uid())`. Nunca `USING (true)` sobre datos privados ni `SECURITY DEFINER`.
- Migraciones solo con `aws amplifygen3 local migration create --description "..."`. Nunca se edita una ya aplicada.
- Causas (valores exactos): `environment`, `animals`, `education`, `health`, `hunger_poverty`, `equality_inclusion`, `children_elderly`, `emergencies`.
- Idiomas: `es` (por defecto) y `en`. Todo texto visible sale de `messages/{es,en}.json`.
- Identidad visual de `docs/concepto.html`: amarillo `#ffd21f`, rojo `#d52b1e`, tinta `#1b1712`, fuentes Familjen Grotesk (títulos) + Atkinson Hyperlegible (texto).
- Datos semilla **ficticios**, marcados en la UI como ejemplo.

## Review Focus

1. **Un anónimo intenta leer organizaciones `pending` u oportunidades `draft`** → debe recibir `[]`. Prueba en Task 6.
2. **Un miembro de la organización A intenta editar una oportunidad de la organización B** → debe fallar o afectar 0 filas. Prueba en Task 6.
3. **Una organización `pending` intenta poner una oportunidad en `published`** → el insert o update es rechazado. Prueba en Task 6.
4. **Un usuario intenta cambiar el `status` de su propia organización a `verified`** → es rechazado por los grants de columna. Prueba en Task 6.
5. **Las claves de `messages/es.json` y `messages/en.json` se desincronizan** (falta una traducción) → la prueba de paridad falla. Prueba en Task 3.

---

### Task 0: Preparación de la cuenta y evidencias (manual, con el autor)

No es código. Cada paso deja una evidencia en `docs/evidencias/` (capturas en `.png`, que sí se commitean) o una nota en `docs/evidencias/README.md`.

- [ ] **Step 1: Instalar el AWS Agent Toolkit y el skill de Amplify, y usarlo.** Tomar capturas de la instalación y de una respuesta del skill. Guardar `docs/evidencias/01-agent-toolkit.png` y `02-amplify-skill.png`. Este es un requisito de entrega, así que no se omite.
- [ ] **Step 2: Verificar que Gen 3 existe en us-east-2.** Run: `aws amplifygen3 app list --region us-east-2 --profile volunteer`. Expected: `No apps found in this account and region.` o una lista. Si responde `Amplify is not available in the us-east-2 Region.`, **parar** y avisar al autor: cambia la arquitectura. Si responde `invalid choice`, actualizar AWS CLI v2.
- [ ] **Step 3: Límite de gasto y presupuesto.** El autor configura un límite de gasto en AWS Settings > Billing. Luego crear un AWS Budget mensual de 10 USD con alerta al 80 %. Anotar ambos en `docs/evidencias/README.md`.
- [ ] **Step 4: SES fuera del sandbox.** En SES (us-east-2): crear la identidad de dominio para el subdominio (p. ej. `cerca.<dominio>`), agregar los registros DKIM/SPF en el DNS del autor y enviar la solicitud de acceso de producción (caso de uso: emails transaccionales de una plataforma de voluntariado; volumen bajo). Anotar la fecha de envío.
- [ ] **Step 5: Credenciales de Google OAuth.** En Google Cloud Console, crear un cliente OAuth "Web". Se usa en Task 5 y Task 9.
- [ ] **Step 6: Commit de evidencias**

```bash
git add docs/evidencias
git commit -m "docs: add Agent Toolkit evidence and account setup notes"
```

---

### Task 1: Proyecto Next.js con la cadena de calidad

**Files:**
- Create: `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `next.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `eslint.config.mjs`, `.prettierrc.json`, `lefthook.yml`, `commitlint.config.mjs`, `vitest.config.ts`, `.nvmrc`, `.editorconfig`, `LICENSE`, `.github/pull_request_template.md`, `.github/dependabot.yml`
- Modify: `.gitignore` (agregar `.secrets/`, `.env*`, `/.amplify/`, `node_modules`, `.next`, `coverage`, `playwright-report`)
- Test: `src/lib/smoke.test.ts`

**Interfaces:**
- Produces: scripts de `package.json`: `dev` (= `next dev`), `build` (= `next build`), `typecheck` (= `tsc --noEmit`), `lint` (= `eslint .`), `format` (= `prettier --write .`), `test` (= `vitest run`), `test:integration` (= `vitest run --config vitest.integration.config.ts`). Alias de import `@/*` → `src/*`.

- [ ] **Step 1: Scaffold.** Run: `pnpm create next-app@latest . --ts --app --src-dir --tailwind --eslint --import-alias "@/*" --use-pnpm --no-cache-components`. Expected: `next` ≥ 16.2 en `package.json`. Si es menor, `pnpm add next@latest`.
- [ ] **Step 2: Endurecer `tsconfig.json`:** `"strict": true`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`, `"noImplicitOverride": true`. Agregar `"engines": { "node": ">=22.12" }` y `"packageManager"` a `package.json`. Poner `22.12` en `.nvmrc`.
- [ ] **Step 3: ESLint + Prettier.** En `eslint.config.mjs` (flat config): `eslint-config-next`, `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked` con `parserOptions.projectService: true`, `eslint-plugin-jsx-a11y` recommended, `eslint-plugin-import-x` con `import-x/order`, `eslint-config-prettier` al final. Reglas: `@typescript-eslint/no-explicit-any: error`, `@typescript-eslint/no-floating-promises: error`.
- [ ] **Step 4: Escribir la prueba de humo** en `src/lib/smoke.test.ts`: `expect(1 + 1).toBe(2)`. Configurar `vitest.config.ts` con `include: ['src/**/*.test.ts']` y el alias `@`.
- [ ] **Step 5: Correr todo.** Run: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. Expected: los cuatro terminan con código 0.
- [ ] **Step 6: Lefthook + commitlint.** En `lefthook.yml`: `pre-commit` corre `eslint --fix` y `prettier --write` sobre `{staged_files}` (glob `*.{ts,tsx,js,mjs,json,css,md}`) con `stage_fixed: true`, más `pnpm typecheck`. `commit-msg` corre `pnpm commitlint --edit {1}`. `commitlint.config.mjs` extiende `@commitlint/config-conventional`. Run: `pnpm lefthook install`.
- [ ] **Step 7: Verificar que commitlint rechaza.** Run: `echo "cosas varias" | pnpm commitlint`. Expected: falla con `subject may not be empty` / `type may not be empty`.
- [ ] **Step 8: Tema base.** En `globals.css` y `layout.tsx`: cargar Familjen Grotesk (500, 700) y Atkinson Hyperlegible (400, 700) con `next/font/google`, y declarar los tokens de Tailwind `--color-sun: #ffd21f`, `--color-flag: #d52b1e` y `--color-ink: #1b1712`, más un modo oscuro con `prefers-color-scheme`.
- [ ] **Step 9: Archivos del repo.** `LICENSE` MIT (titular: ArgeNH, 2026), `.editorconfig` (utf-8, lf, 2 espacios), plantilla de PR (qué cambia, cómo se probó, capturas), `dependabot.yml` semanal para `npm` y `github-actions`.
- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with lint, format, hooks and tests"
```

---

### Task 2: CI en GitHub Actions

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: los scripts de Task 1.
- Produces: el check requerido `ci / verify`, que es el que protege `main`.

- [ ] **Step 1: Escribir `ci.yml`.** Trigger: `pull_request` y `push` a `main`. Job `verify` en `ubuntu-latest`: `actions/checkout`, `pnpm/action-setup`, `actions/setup-node` con `node-version-file: .nvmrc` y `cache: pnpm`, `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. Job `secrets`: `gitleaks/gitleaks-action` sobre el historial completo (`fetch-depth: 0`). Las acciones van fijadas por SHA o por versión mayor.
- [ ] **Step 2: Push de la rama y abrir el PR.** Run: `gh pr create --fill`. Expected: `verify` y `secrets` en verde.
- [ ] **Step 3: Proteger `main`.** Run: `gh api -X PUT repos/ArgeNH/social-volunteer/branches/main/protection` con los checks requeridos `verify` y `secrets`, `enforce_admins: false` y `required_pull_request_reviews: null`. Expected: `gh api repos/ArgeNH/social-volunteer/branches/main/protection` muestra ambos checks.
- [ ] **Step 4: Commit** (incluido en el PR del Step 2)

```bash
git add .github/workflows/ci.yml
git commit -m "ci: add verify and secret-scan workflow"
```

---

### Task 3: i18n con next-intl y causas

**Files:**
- Create: `src/i18n/routing.ts`, `src/i18n/request.ts`, `src/proxy.ts` (Next 16; si la versión instalada todavía usa `middleware.ts`, usar ese nombre), `messages/es.json`, `messages/en.json`, `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`, `src/components/locale-switcher.tsx`, `src/lib/causes.ts`
- Modify: `src/app/layout.tsx`, `next.config.ts` (plugin de next-intl)
- Test: `src/i18n/messages.test.ts`, `src/lib/causes.test.ts`

**Interfaces:**
- Produces:
  - `routing` de next-intl con `locales: ['es', 'en']`, `defaultLocale: 'es'` y `localePrefix: 'always'`.
  - `export const CAUSES = ['environment','animals','education','health','hunger_poverty','equality_inclusion','children_elderly','emergencies'] as const; export type Cause = typeof CAUSES[number]; export function isCause(v: unknown): v is Cause`
  - Claves de mensajes `causes.<cause>` en ambos idiomas.
  - `<LocaleSwitcher />` (client component) que conserva la ruta actual.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
// src/i18n/messages.test.ts
import es from '../../messages/es.json'
import en from '../../messages/en.json'
const keys = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v ? keys(v, `${p}${k}.`) : [`${p}${k}`]))
test('es and en have the same keys', () => {
  expect(keys(en).sort()).toEqual(keys(es).sort())
})
test('every cause has a label in both locales', () => {
  for (const c of CAUSES) { expect(es.causes[c]).toBeTruthy(); expect(en.causes[c]).toBeTruthy() }
})
// src/lib/causes.test.ts
test('isCause', () => { expect(isCause('animals')).toBe(true); expect(isCause('cats')).toBe(false); expect(isCause(3)).toBe(false) })
```

- [ ] **Step 2: Run.** `pnpm test`. Expected: FAIL (módulos inexistentes).
- [ ] **Step 3: Implementar** routing, request config, proxy y `[locale]/layout.tsx` (con `<html lang={locale}>`), `causes.ts` y los mensajes. Etiquetas ES: Ambiente, Animales, Educación, Salud, Hambre y pobreza, Igualdad e inclusión, Niñez y personas mayores, Emergencias. EN: Environment, Animals, Education, Health, Hunger and poverty, Equality and inclusion, Children and older people, Emergencies. La página de inicio muestra el nombre "Cerca", el lead del concepto y el switcher.
- [ ] **Step 4: Run.** `pnpm test && pnpm build`. Expected: PASS. Además `pnpm dev`: `/` redirige a `/es`, y `/en` muestra el inglés.
- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(i18n): add es/en routing, messages and cause list"
```

---

### Task 4: Variables de entorno validadas

**Files:**
- Create: `src/lib/env.ts`
- Test: `src/lib/env.test.ts`

**Interfaces:**
- Produces:
  - `export function parsePublicEnv(src: Record<string, string | undefined>): PublicEnv`, donde `PublicEnv = { AMPLIFY_BACKEND_URL: string; AMPLIFY_BACKEND_PUBLISHABLE_KEY: string }`.
  - `export const publicEnv: PublicEnv`, parseado de `process.env` en el primer acceso (no al importar, para no romper `next build`).
  - Las semanas siguientes agregan aquí sus variables de servidor en `parseServerEnv`.

- [ ] **Step 1: Escribir las pruebas que fallan:** con URL `https://x.example` y key `hpk_v1.abc` devuelve ambos valores; sin URL lanza `ZodError` cuyo mensaje contiene `AMPLIFY_BACKEND_URL`; con URL `not-a-url` también lanza.
- [ ] **Step 2: Run** `pnpm test src/lib/env.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar** con Zod: `z.string().url()` para la URL y `z.string().min(1)` para la key.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/lib/env.ts src/lib/env.test.ts
git commit -m "feat: validate backend env vars with zod"
```

---

### Task 5: Backend Gen 3 local, clientes y configuración de auth

**Files:**
- Create (con el CLI): `amplify.jsonc`, `migrations/`, `.secrets/` (ignorado)
- Create: `src/lib/backend/browser.ts`, `src/lib/backend/server.ts`, `.secrets/client_secrets.env` (ignorado)
- Modify: `next.config.ts` (bloque `env` con `AMPLIFY_BACKEND_URL` y `AMPLIFY_BACKEND_PUBLISHABLE_KEY`)

**Interfaces:**
- Consumes: `publicEnv` (Task 4).
- Produces:
  - `export function backend(): BackendClient`, solo para el navegador (`'use client'` o efectos). Se crea una vez con `createClient(url, key, { auth: { sessionStore: 'cookie', locale } })`.
  - `export async function getServerUser(): Promise<{ id: string; email: string | undefined; name: string | undefined } | null>`. Usa `createServerAuth({ baseUrl: \`${url}/auth\`, publishableKey, cookies: await cookies() })`. Importa `server-only`.

- [ ] **Step 1: Init.** Run: `aws amplifygen3 local init --type fullstack`. Expected: se crean `amplify.jsonc`, `migrations/` y `.secrets/`, y se instala `@aws-amplifygen3/backend-client-js`. Confirmar que `.secrets/` está en `.gitignore`.
- [ ] **Step 2: Configurar `backend.auth`** en `amplify.jsonc`:

```jsonc
"auth": {
  "appName": "Cerca",
  "emailAndPassword": { "enabled": true, "minPasswordLength": 10 },
  "socialProviders": {
    "google": { "clientId": "<client id de Task 0>", "clientSecret": "${env:GOOGLE_CLIENT_SECRET}" }
  }
}
```

`GOOGLE_CLIENT_SECRET=...` va en `.secrets/client_secrets.env`. El `clientId` no es secreto.
- [ ] **Step 3: `next.config.ts`:** agregar el bloque `env` con las dos variables (ver Interfaces).
- [ ] **Step 4: Implementar `browser.ts` y `server.ts`** según Interfaces. En `browser.ts`, `locale` viene de un parámetro de `backend(locale?: 'es' | 'en')`, que solo se usa la primera vez.
- [ ] **Step 5: Arrancar.** Run (en segundo plano): `aws amplifygen3 local run`. Expected: la línea `Starting frontend dev server on port N` y el dev server listo.
- [ ] **Step 6: Preflight CORS.** Run: `curl -si -X OPTIONS -H 'Origin: http://localhost:<N>' -H 'Access-Control-Request-Method: GET' <local endpoint>/auth/get-session`. Expected: `access-control-allow-origin: http://localhost:<N>`.
- [ ] **Step 7: Commit**

```bash
git add amplify.jsonc migrations next.config.ts src/lib/backend .gitignore package.json pnpm-lock.yaml
git commit -m "feat(backend): init Amplify Gen 3 backend with email and Google sign-in"
```

---

### Task 6: Migraciones del modelo base con RLS

**Files:**
- Create (con `local migration create`): `migrations/<ts>_extensions.sql`, `migrations/<ts>_profiles.sql`, `migrations/<ts>_organizations.sql`, `migrations/<ts>_opportunities.sql`
- Create: `vitest.integration.config.ts`, `tests/integration/helpers.ts`, `tests/integration/rls.test.ts`, `src/lib/backend/types.ts` (generado)

**Interfaces:**
- Produces (tablas y tipos que S2–S4 consumen):
  - enums `cause` (los 8 valores exactos), `org_status` (`pending`, `verified`, `rejected`), `opp_status` (`draft`, `published`, `closed`), `schedule_type` (`one_off`, `recurring`), `member_role` (`owner`, `member`).
  - `profiles(user_id text pk default auth.uid() references auth."user"(id) on delete cascade, display_name text, locale text not null default 'es' check (locale in ('es','en')), home_city text, home_lat double precision, home_lng double precision, favorite_causes cause[] not null default '{}', digest_opt_in boolean not null default false, adult_confirmed_at timestamptz, is_admin boolean not null default false, created_at timestamptz not null default now())`
  - `organizations(id uuid pk default gen_random_uuid(), owner_user_id text not null default auth.uid(), name text not null, legal_id text not null, website text, socials jsonb not null default '{}', description text not null, city text not null, region text not null, country text not null default 'CO', status org_status not null default 'pending', rejection_reason text, verified_at timestamptz, is_sample boolean not null default false, created_at timestamptz not null default now())`
  - `org_members(org_id uuid references organizations on delete cascade, user_id text default auth.uid(), role member_role not null, primary key (org_id, user_id))`
  - `opportunities(id uuid pk, org_id uuid not null references organizations on delete cascade, title text not null, description text not null, cause cause not null, is_remote boolean not null default false, address text, city text, region text, country text, lat double precision, lng double precision, schedule_type schedule_type not null, recurrence_text text, duration_hours numeric(4,1) not null, min_age int not null default 18, skills text[] not null default '{}', languages text[] not null default '{es}', includes jsonb not null default '{}', contact text, auto_approve boolean not null default false, status opp_status not null default 'draft', is_sample boolean not null default false, created_at timestamptz not null default now(), check (is_remote or (lat is not null and lng is not null)))`
  - `opportunity_sessions(id uuid pk, opportunity_id uuid not null references opportunities on delete cascade, starts_at timestamptz not null, ends_at timestamptz not null, spots_total int not null check (spots_total > 0), check (ends_at > starts_at))`
  - `src/lib/backend/types.ts` generado con `aws amplifygen3 local gen-types` y usado como `createClient<Database>`.

- [ ] **Step 1: Extensiones.** Migración `extensions`: `create extension if not exists "earthdistance" with schema extensions cascade;`, y lo mismo para `"unaccent"` y `"pg_trgm"`. Run: `aws amplifygen3 local migration apply`. Expected: `"ok": true`. Si alguna no está en la imagen local, quitarla de este archivo y anotarla en el plan de S2. (`vector` se agrega en S4.)
- [ ] **Step 2: Escribir las pruebas de RLS que fallan** en `tests/integration/rls.test.ts`. `helpers.ts` exporta `newUser(tag): Promise<{ client, id, email }>` (sign-up + sign-in con `createClientFromEnv()`) y `anon()`. Hay un `afterAll` que borra los usuarios con `aws amplifygen3 local backend user delete --email <e> --yes`. Casos:
  - `anon cannot read pending organizations` → user A crea una organización. `anon().from('organizations').select()` → `data` tiene longitud 0.
  - `owner can read own pending organization` → A la ve (longitud 1).
  - `user cannot set own organization to verified` → `A.from('organizations').update({ status: 'verified' })` → `error` no nulo (código `42501`).
  - `pending org cannot publish` → A inserta una oportunidad con `status: 'published'` → `error` no nulo. Con `status: 'draft'` funciona.
  - `member of A cannot edit B's opportunity` → B crea su organización y una oportunidad. `A.from('opportunities').update({ title: 'x' }).eq('id', oppB)` → 0 filas afectadas (`select()` tras el update devuelve `[]`).
  - `anon reads published opportunities of verified orgs only` → verificar la organización de A con `aws amplifygen3 local db query "update public.organizations set status='verified' where id='<id>'"`. A publica. `anon` ve 1. La `draft` de B no aparece.
  - `profiles are private` → A inserta su perfil. B hace `select` en `profiles` → solo ve el suyo (0 filas si no tiene perfil).
- [ ] **Step 3: Run.** `pnpm test:integration` con el stack local corriendo. Expected: FAIL (tablas inexistentes).
- [ ] **Step 4: Migración `profiles`.** Políticas `select`, `insert` y `update` propias con `(select auth.uid()) = user_id`. `grant select, insert on profiles to authenticated` y `grant update (display_name, locale, home_city, home_lat, home_lng, favorite_causes, digest_opt_in, adult_confirmed_at) on profiles to authenticated` (sin `is_admin`).
- [ ] **Step 5: Migración `organizations` + `org_members`.** Políticas:
  - `organizations` select `to anon, authenticated using (status = 'verified')`, y además select `to authenticated using (id in (select org_id from org_members where user_id = (select auth.uid())) or owner_user_id = (select auth.uid()))`.
  - insert `with check (owner_user_id = (select auth.uid()) and status = 'pending')`.
  - update `using (id in (select org_id from org_members where user_id = (select auth.uid()) and role = 'owner'))`.
  - `grant select on organizations to anon, authenticated`, `grant insert (name, legal_id, website, socials, description, city, region, country) on organizations to authenticated` y `grant update (name, legal_id, website, socials, description, city, region, country) on organizations to authenticated`.
  - `org_members`: select propia, insert `with check (user_id = (select auth.uid()) and role = 'owner' and org_id in (select id from organizations where owner_user_id = (select auth.uid())))`.
  - Índices en `org_members(user_id)` y `organizations(owner_user_id)`.
- [ ] **Step 6: Migración `opportunities` + `opportunity_sessions`.** Políticas:
  - `opportunities` select `to anon, authenticated using (status = 'published' and org_id in (select id from organizations where status = 'verified'))`, y además select de miembros por `org_id in (select org_id from org_members where user_id = (select auth.uid()))`.
  - insert y update de miembros con `with check (org_id in (<miembros>) and (status <> 'published' or org_id in (select id from organizations where status = 'verified')))`. Delete de miembros.
  - `opportunity_sessions` hereda: select `using (opportunity_id in (select id from opportunities))` (aplica la RLS de quien llama); escritura `using/with check (opportunity_id in (select id from opportunities where org_id in (<miembros>)))`.
  - Grants: select a `anon, authenticated`; insert, update y delete a `authenticated`. Índices en `org_id`, `opportunity_id`, `status`, `cause` y `opportunity_sessions(starts_at)`.
- [ ] **Step 7: Run.** `aws amplifygen3 local migration apply && pnpm test:integration`. Expected: PASS en los 7 casos. Luego `aws amplifygen3 local db lint`: sin hallazgos.
- [ ] **Step 8: Tipos.** Run: `aws amplifygen3 local gen-types` → guardar en `src/lib/backend/types.ts`, y usar `createClient<Database>` en `browser.ts`. `pnpm typecheck` debe pasar.
- [ ] **Step 9: Commit**

```bash
git add migrations tests vitest.integration.config.ts src/lib/backend/types.ts src/lib/backend/browser.ts
git commit -m "feat(db): add profiles, organizations and opportunities with RLS"
```

---

### Task 7: Pantallas de login, registro y perfil

**Files:**
- Create: `src/app/[locale]/(auth)/ingresar/page.tsx`, `src/app/[locale]/(auth)/registro/page.tsx`, `src/features/auth/auth-form.tsx`, `src/features/auth/errors.ts`, `src/features/auth/use-session.ts`, `src/features/profile/ensure-profile.ts`, `src/components/site-header.tsx`
- Modify: `messages/es.json`, `messages/en.json` (claves `auth.*`)
- Test: `src/features/auth/errors.test.ts`, `src/features/profile/ensure-profile.test.ts`

**Interfaces:**
- Consumes: `backend()` (Task 5), tabla `profiles` (Task 6).
- Produces:
  - `export type AuthErrorKey = 'invalidCredentials' | 'passwordTooShort' | 'userExists' | 'network' | 'unknown'` y `export function authErrorKey(err: { code?: string; status?: number } | null): AuthErrorKey | null`.
  - `export async function ensureProfile(client: BackendClient, user: { id: string; name?: string }, locale: 'es' | 'en'): Promise<void>`: inserta el perfil, y un `23505` (ya existe) cuenta como éxito.
  - `useSession(): { status: 'loading' | 'signedIn' | 'signedOut'; user: { id: string; email?: string; name?: string } | null }`.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
// errors.test.ts
expect(authErrorKey({ code: 'INVALID_EMAIL_OR_PASSWORD' })).toBe('invalidCredentials')
expect(authErrorKey({ code: 'PASSWORD_TOO_SHORT' })).toBe('passwordTooShort')
expect(authErrorKey({ code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' })).toBe('userExists')
expect(authErrorKey({ status: 0 })).toBe('network')
expect(authErrorKey({ code: 'WHATEVER' })).toBe('unknown')
expect(authErrorKey(null)).toBeNull()
// ensure-profile.test.ts (cliente falso que registra llamadas)
// - inserta { user_id, display_name: name, locale } en 'profiles'
// - resuelve sin lanzar si el insert devuelve error { code: '23505' }
// - lanza si devuelve otro error
```

- [ ] **Step 2: Run** `pnpm test`. Expected: FAIL.
- [ ] **Step 3: Implementar** `errors.ts` y `ensure-profile.ts` según Interfaces.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: UI.** `auth-form.tsx` (client) con modos `signIn` y `signUp`: email, contraseña (mínimo 10), nombre (solo registro), botón "Continuar con Google" (`backend().auth.signIn.social({ provider: 'google', callbackURL: \`/${locale}\` })`), errores con `t(\`auth.errors.${key}\`)`, estado de envío y foco visible. Tras el login, `ensureProfile` y redirección a `/${locale}`. `site-header.tsx` muestra "Ingresar" o el nombre del usuario + "Salir" (`signOut`), y el `LocaleSwitcher`. Mientras `status === 'loading'`, un placeholder del mismo tamaño.
- [ ] **Step 6: Verificación manual en local.** Con `local run`: registrarse, recargar y seguir con sesión, salir, entrar de nuevo, y probar un error de contraseña. Los emails de verificación llegan a Mailpit local. Expected: todo funciona en `/es` y `/en`.
- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(auth): add sign-in, sign-up, Google and profile creation"
```

---

### Task 8: Datos semilla de Bogotá

**Files:**
- Create: `scripts/seed/bogota-places.ts` (lista curada de unos 25 puntos con nombre de localidad y coordenadas), `scripts/seed/generate.ts`, `scripts/seed/to-sql.ts`, `scripts/seed/run.ts`, `seed/bogota.sql` (generado y commiteado)
- Test: `scripts/seed/generate.test.ts`

**Interfaces:**
- Consumes: `CAUSES` (Task 3), esquema de Task 6.
- Produces:
  - `export function generateSeed(opts: { seed: number; now: Date }): SeedData`, donde `SeedData = { orgs: SeedOrg[]; opportunities: SeedOpp[]; sessions: SeedSession[] }`. Es determinista con el mismo `seed` y `now`.
  - `export function toSql(data: SeedData): string`: inserts multi-fila en `organizations` (status `verified`, `is_sample true`, `owner_user_id` = `'seed'`), `opportunities` (status `published`, `is_sample true`) y `opportunity_sessions`, escapando comillas simples.
  - Script `pnpm seed:local` = `tsx scripts/seed/run.ts > seed/bogota.sql && aws amplifygen3 local db query --file seed/bogota.sql`.

- [ ] **Step 1: Escribir las pruebas que fallan:**
  - `≥ 10 orgs and ≥ 40 opportunities`.
  - `every cause appears at least 3 times`.
  - `in-person opportunities are inside Bogotá bbox`: lat entre 4.45 y 4.85, lng entre −74.25 y −73.99.
  - `≥ 15 % are remote and have null lat/lng`.
  - `recurring opportunities have sessions weekly for the next 8 weeks from now`: 8 sesiones, todas después de `now`, separadas 7 días.
  - `one_off have exactly 1 session`.
  - `deterministic`: dos llamadas iguales producen el mismo `toSql`.
  - `toSql escapes quotes`: un título con `'` produce `''`.
- [ ] **Step 2: Run** `pnpm test scripts/seed`. Expected: FAIL. (Agregar `scripts/**/*.test.ts` al `include` de Vitest.)
- [ ] **Step 3: Implementar** con un PRNG con semilla (`s = s * 16807 % 2147483647`). Los textos de organizaciones y oportunidades van en español, son verosímiles y variados por causa (siembras en cerros, comedores comunitarios, refugios de animales, tutorías, acompañamiento a personas mayores, brigadas de gestión de riesgo, etc.). Los nombres son claramente ficticios: no usar nombres de ONG reales.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Cargar en local.** Run: `pnpm seed:local`, luego `aws amplifygen3 local db query "select count(*) from public.opportunities where status='published'"`. Expected: ≥ 40.
- [ ] **Step 6: Aviso de ejemplo en la UI:** en `[locale]/page.tsx`, mostrar el conteo de oportunidades visibles y la línea "Datos de ejemplo: las organizaciones y voluntariados son ficticios." (`home.sampleNotice` en ambos idiomas).
- [ ] **Step 7: Commit**

```bash
git add scripts/seed seed messages src/app package.json vitest.config.ts
git commit -m "feat(seed): add deterministic fictitious Bogotá seed data"
```

---

### Task 9: Primer deploy a `preview`, git y subdominio

Cada paso que crea recursos se anuncia al autor antes de ejecutarlo.

- [ ] **Step 1: Crear la app.** Run: `aws amplifygen3 app get --app cerca --region us-east-2` (expected: no existe) y luego `aws amplifygen3 create --name cerca --region us-east-2`. Expected: `amplify.jsonc` con `deploy.build` = `npx @aws-amplifygen3/adapter-nextjs` y `output_directory` `.amplify`.
- [ ] **Step 2: Secreto de Google en el backend.** Run: `printf %s "$GOOGLE_CLIENT_SECRET" | aws amplifygen3 var set GOOGLE_CLIENT_SECRET --secret --scope BACKEND --env preview`.
- [ ] **Step 3: Deploy.** Run: `aws amplifygen3 deploy` (preview). Expected: se aplican las migraciones y se imprime la URL `Visit:`. Con un backend nuevo puede quedar en `Queued` hasta una hora.
- [ ] **Step 4: Semilla en preview.** Run: `aws amplifygen3 db query --file seed/bogota.sql --env preview`. Expected: el conteo es ≥ 40.
- [ ] **Step 5: Conectar git.** Run: `aws amplifygen3 app edit --git . --git-branch main`. Luego ajustar `aws amplifygen3 env edit` para que **`main` vaya a `preview`** y `production` no siga ninguna rama (la promoción es manual). Expected: la salida `✓ Environment branches updated:` lo confirma.
- [ ] **Step 6: Subdominio.** Con el subdominio que elija el autor: configurarlo en el entorno `preview` siguiendo `references/domains.md` del skill de Amplify, y agregar los registros DNS que imprime el CLI. Expected: `https://<subdominio>` sirve la app con HTTPS.
- [ ] **Step 7: Google OAuth.** En el cliente de Google: origen autorizado `https://<subdominio>` y redirect URI `<AMPLIFY_BACKEND_URL de preview>/auth/callback/google` (tomado de `aws amplifygen3 deployment get --id <id> --output json`).
- [ ] **Step 8: Verificación en el navegador.** Registrarse con email, entrar con Google, recargar y seguir con sesión, cambiar de idioma, y ver el conteo de oportunidades. Borrar después los usuarios de prueba con `aws amplifygen3 backend user delete --env preview --email <e> --yes`.
- [ ] **Step 9: Commit**

```bash
git add amplify.jsonc
git commit -m "chore(deploy): create Amplify app and connect preview to main"
```

---

### Task 10: Investigar una fuente real de convocatorias (máximo 1 h)

**Files:**
- Create: `docs/research/fuentes-datos.md`

- [ ] **Step 1: Investigar** portales de datos abiertos (datos.gov.co, datosabiertos.bogota.gov.co), redes o sistemas nacionales de voluntariado en Colombia, plataformas internacionales con API pública, y ONG de Bogotá que publiquen convocatorias. Para cada fuente anotar: URL, formato (API, CSV, web), licencia o permiso, frecuencia de actualización, si trae ubicación y fechas, y esfuerzo estimado de importación.
- [ ] **Step 2: Recomendar** una fuente (o "ninguna usable") con su porqué, y presentarla al autor para decidir en el plan de S2.
- [ ] **Step 3: Commit**

```bash
git add docs/research/fuentes-datos.md
git commit -m "docs: research real volunteering data sources"
```
