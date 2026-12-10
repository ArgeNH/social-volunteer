# Una Mano: plan intermedio de nombre

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Renombrar el producto visible de "Cerca" a **Una Mano** (EN: *Lend a Hand*) para que quien busca voluntariado reconozca de qué se trata, en español y en inglés.

**Architecture:** Solo cambia la marca visible: textos, wordmark, metadatos, correos de auth y documentación. Los identificadores internos se quedan como están: app de Amplify `cerca`, repo `social-volunteer`, dominio `social-volunteer.argenh.dev`, nombres de archivos de planes y specs, y ids de la base. Así el cambio se puede revertir con un solo `git revert`.

**Tech Stack:** Next.js 16 + next-intl (`messages/*.json`), Amplify Gen 3 (`amplify.jsonc`), skill `ui-ux-pro-max:brand` (`docs/brand-guidelines.md` como fuente de verdad).

**Spec:** `docs/superpowers/specs/2026-12-09-cerca-design.md`. El spec no fija el nombre. La decisión del autor (2026-12-10) fue elegir "Una Mano" entre Voluntariado Cerca, Una Mano, Convite y Voluntá.

## Global Constraints

- Nombre: **Una Mano** en ambos idiomas. En inglés solo se traduce el lema, no el nombre.
- Lema: ES "Voluntariado cerca de ti", EN "Volunteering near you". El lema lleva la palabra que la gente busca.
- Wordmark: "Una Mano" seguido del punto rojo (`text-flag`), igual que hoy. Tipografías y colores sin cambios (Familjen Grotesk, Atkinson Hyperlegible, amarillo y rojo).
- Correo de auth: `Una Mano <no-reply@social-volunteer.argenh.dev>`. La dirección no cambia, así que SES no necesita otra verificación.
- Producción no se despliega en este plan. Solo preview, al hacer merge.
- El botón "Cerca de mí" conserva su texto: describe una acción, no la marca.

## Review Focus

1. **Restos de "Cerca" como marca** en la UI, los correos o los metadatos (título de pestaña, `og:title`). Lo comprueba una prueba que recorre `messages/*.json`.
2. **El aviso de privacidad nombra al responsable del producto con el nombre nuevo.** Es un documento legal: un nombre viejo confunde a quien ejerce sus derechos.
3. **Correos de verificación** llegan con el remitente "Una Mano". Se verifica en preview con el simulador de SES.
4. **Ancho del wordmark a 360 px:** "Una Mano." es más largo que "Cerca." y no debe desbordar el header junto al selector de idioma y "Ingresar".

---

### Task 1: Guía de marca

**Files:**
- Create: `docs/brand-guidelines.md`, a partir de `templates/brand-guidelines-starter.md` de la skill brand

- [ ] **Step 1:** Completar nombre, lema (ES/EN), propuesta de valor, voz, wordmark, paleta y tipografías **actuales** (sin cambiarlas):
  - Propuesta de valor: "Para quien quiere ayudar y no sabe dónde, Una Mano muestra voluntariados verificados cerca, con fecha, lugar y quién organiza."
  - Voz: cercana, directa y concreta. Tutea en español. Nunca culpa ni dramatiza la necesidad.
  - Qué no somos: no recaudamos donaciones ni intermediamos dinero.
  - Origen del nombre: "echar una mano" y "lend a hand" significan lo mismo en los dos idiomas.
- [ ] **Step 2:** Correr `node <skill>/scripts/inject-brand-context.cjs --json` y verificar que lee el nombre y el lema. No correr `sync-brand-to-tokens` sin revisar antes su aviso: el proyecto ya tiene tokens en `globals.css`.
- [ ] **Step 3:** Commit `docs(brand): brand guidelines for Una Mano`.

### Task 2: Renombrar la marca en la app

**Files:**
- Modify:
  - `messages/es.json` y `messages/en.json`: `meta.title`, `meta.description`, `home.lead`, `privacy.intro`, `privacy.controller` y `privacy.age`
  - `src/app/[locale]/page.tsx:12` y `src/components/site-header.tsx:25`: el wordmark
  - `src/app/[locale]/voluntariados/[id]/page.tsx:31` y `src/app/[locale]/privacidad/page.tsx:12`: el sufijo ` · Una Mano`
- Create: `src/lib/brand.ts` con `export const BRAND = 'Una Mano'`, usado por el wordmark y los títulos
- Test: `src/lib/brand.test.ts`

- [ ] **Step 1: Prueba** `no message uses "Cerca" as the brand`: recorre los valores de `messages/*.json` y falla si alguno contiene `Cerca` como palabra suelta. La única excepción es `search.nearMe` ("Cerca de mí"). Correrla y ver que falla.
- [ ] **Step 2:** Implementar los cambios. `meta.description`: ES "Una Mano: voluntariado cerca de ti", EN "Una Mano: volunteering near you". Correr la prueba y verla pasar.
- [ ] **Step 3: Chrome (local):**
  - el título de pestaña y el `og:title` de una ficha dicen "Una Mano";
  - el header a 360 px no desborda;
  - el aviso de privacidad nombra "Una Mano".
- [ ] **Step 4:** Commit `feat(brand): rename the visible brand to Una Mano`.

### Task 3: Correos y documentación

**Files:**
- Modify:
  - `amplify.jsonc`: `appName` (×3) y `from` (×2)
  - `README.md`: título, lema y una línea que explique el nombre
  - `docs/evidencias/README.md`: una fila con el cambio de nombre

- [ ] **Step 1:** Cambiar `appName` a "Una Mano" y `from` a `Una Mano <no-reply@social-volunteer.argenh.dev>`. Correr `aws amplifygen3 local run` y registrarse con un usuario de prueba. Mailpit debe mostrar el remitente y el asunto con "Una Mano".
- [ ] **Step 2:** README y evidencias.
- [ ] **Step 3:** Commit `chore(brand): auth emails and docs say Una Mano`.

### Task 4: Cierre

- [ ] **Step 1:** `pnpm typecheck && pnpm lint && pnpm test && pnpm test:integration && pnpm build`.
- [ ] **Step 2:** PR con la skill `mattpocock-skills:pr`.
- [ ] **Step 3:** Después del merge, en preview:
  - registro con el simulador de SES (`success+…@simulator.amazonses.com`): la métrica Send de SES sube y el remitente es "Una Mano" (se revisa en la respuesta del backend o en los logs);
  - recorrido en Chrome: portada, ficha y privacidad;
  - borrar solo el usuario de prueba, filtrando por su correo.

**Fuera de este plan** (decisiones aparte del autor):
- logo o isotipo gráfico (una mano) y favicon;
- dominio propio (por ejemplo `unamano.*`);
- renombrar la app de Amplify o el repo.
