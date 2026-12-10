# Landing de Una Mano: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Design rules: `taste-skill:design-taste-frontend` (read `copy.md`, `copy-voice.md`, `system.md`, `layout-v4.md`, `sections.md` before building).

**Goal:** A presentation page at `/[locale]` that says what Una Mano is, shows the real product big, and sends people to the search. The search with its map moves to `/[locale]/buscar`.

**Architecture:** The landing is a server component that reads real data (the opportunity count and the public calls) with the anonymous `publicBackend`. Its hero stage is a live HTML mock of the search: real results and a static Location map with pins projected from coordinates. It follows the taste-skill rules in our own stack (Tailwind and the brand tokens), without loading the kit's `system.css`, which would collide with the rest of the app. The skill's checks (copy-lint, consistency, check.mjs, gate) run against the dev server's URL.

**Tech Stack:** Next.js 16 (App Router, SSR), next-intl, Tailwind 4, the Amazon Location static map (key `cerca-maps`, which already allows `GetStaticMap`).

**Spec:** `docs/superpowers/specs/2026-12-09-cerca-design.md` and `docs/brand-guidelines.md`.

## Global Constraints

- Kind: **software** (a web app). page type `software`, site-kind `software`, declared in `<meta>`.
- Deal (2026-12-10): hero `product` (the stage holds the app UI); nav `nav-centre`; footer `footer-columns`; close `close-word`; rhythm `space`; buttons `tonal`; mark `ring`, replaced by the client's wordmark ("Una Mano." with the red dot).
- Palette and type: the client's own (`docs/brand-guidelines.md`): ground #FBF8F1, ink #1B1712, accent #D52B1E, sun #FFD21F, Familjen Grotesk + Atkinson Hyperlegible. Not dealt, because the brand already exists. Neither face is on the skill's banned list.
- Main action, word for word in the nav, hero and close: **"Buscar voluntariados"** (EN "Find volunteering") → `/buscar`.
- One section per screen at 1440x900 (`--h` 1 or 2). Equal edges on a 1280 wrap. h1 ≤ 40 characters, on 2 lines.
- Copy: the h1 names the category and the place, with one hard fact on the first screen (the **real** count of published opportunities). No invented proof, figures or testimonials. Buttons are a verb and an object. Software budget: 60–80 words a screen.
- Photographs: stand-ins from Wikimedia Commons (`photos.mjs search`), people volunteering in Colombia (planting, a food bank, a clean-up), with one credits line in the footer. Nothing presents them as Una Mano users. The report lists them.
- Motion: the hero enters once on load; linked cards lift 2px on hover; buttons step on hover and press on click; everything rests under `prefers-reduced-motion`. No fade on scroll.
- No new dependencies.

## Review Focus

1. **Broken links after the move**: the header, favorites, the detail page's "Volver a la búsqueda", the near-me and filter links all point to `/buscar`; a search URL saved with params at `/es?…` redirects to `/es/buscar?…`.
2. **The landing works with no data or no map**: 0 opportunities, a backend error or no key never mean a 500 or an empty hero.
3. **The tablet (768/820) and 390**: the hero stage (the app mock) does not get cut by the fold, and there is no sideways scroll.
4. **Truthful copy**: the count comes from the database; the "Convocatoria pública" cards come from the real rows (`source_url`).
5. **Accessibility**: the mock's static map has `alt`, the mock is `role="img"` with its label, and the headings go h1 → h2 → h3.

---

### Task 1: Move the search to `/buscar`

**Files:**
- Create: `src/app/[locale]/buscar/page.tsx` (today's search page content)
- Modify:
  - `src/app/[locale]/page.tsx` (it becomes the landing, Task 2)
  - `src/features/search/search-view.tsx`, if it builds URLs with `pathname`
  - `src/app/[locale]/voluntariados/[id]/page.tsx` ("Volver a la búsqueda" → `/buscar`)
  - `src/features/favorites/favorites-list.tsx` (empty state → `/buscar`)
  - `src/proxy.ts`: `/{locale}?<search params>` → 308 to `/{locale}/buscar?<same params>`
- Test: `src/proxy.test.ts` or the existing proxy test: `/es?radius=25` redirects to `/es/buscar?radius=25`; `/es` with no params does not redirect.

- [ ] Step 1: Write the redirect test; watch it fail.
- [ ] Step 2: Move the page; add the redirect; update the links. The test passes.
- [ ] Step 3: Commit `feat(search): move the search to /buscar`.

### Task 2: Landing data

**Files:**
- Create: `src/features/landing/landing-data.ts`, which exports `getLandingData(client): Promise<{ total: number; places: number; publicCalls: SearchResult[]; preview: SearchResult[] }>`
- Test: `src/features/landing/landing-data.test.ts`

- `total` and `places` come from `opportunity_places()` (sum and count). `preview` holds the 4 nearest to central Bogotá (`searchOpportunities` with the default filters). `publicCalls` are the results with `source_url`, from a 100 km search.
- If the backend fails, it returns zeros and empty arrays (the landing still renders). Test: `returns zeros instead of throwing when the backend fails`.
- `projectPin(center, zoom, size, point) → {x, y}` (Web Mercator) for the mock's pins. Test with known values: the centre gives the middle of the image.

- [ ] Steps: tests first, watch them fail, implement, watch them pass, commit `feat(landing): real data for the landing page`.

### Task 3: Copy (es/en)

**Files:** `messages/*.json`, namespace `landing`. Draft it first in `docs/brand/landing-copy.md` and run it through `copy-lint.mjs --kind software`.

Voice card: plain and concrete (`copy-registers.md`, the plainest), "tú", sentences of 8–16 words, no humour, house words "voluntariado", "convocatoria", "organización verificada". Never: virtue words, puns on "mano", invented figures.

Sections (plan in screens, 1440x900):
1. **hero** (1): h1 "Voluntariado cerca de ti, en un mapa" (36 characters). Lead: how it works plus the fact ("{total} voluntariados publicados en {places} lugares. Busca por distancia, causa y fecha; cada uno con su organización verificada."). Buttons: "Buscar voluntariados" (primary) and "Ver convocatorias reales" (→ `#convocatorias`). Stage: the app mock (kind: object).
2. **como-funciona** (1): h2 "Encuentra, decide y guarda". Three steps whose order is the content: filters → detail → favorite, each card with a real UI fragment (filter chips, the detail sheet with its badges, the favorite button) (kind: ui).
3. **convocatorias** (1): h2 "Convocatorias reales, con su fuente". The real public-call cards (title, organization, date, badge, link to the detail page) beside a stand-in photograph of volunteering in Bogotá (kind: use, photograph).
4. **confianza** (1): h2 "Organizaciones verificadas y tus datos protegidos". Three plain facts that exist today: the organization is verified before it publishes; the organization sees your email only when it approves you (S3: **out** if it does not exist yet; replace it with "Your favorites are visible only to you"); the privacy notice (Ley 1581) with its link. Picture: a second stand-in photograph (kind: use).
5. **preguntas** (1): FAQ with 4–5 questions (cost: free; who publishes; outside Bogotá: yes, open to Colombia and the world; my data). No picture: the one allowed (FAQ).
6. **footer.closing** (1): `close-word`: h2 "Busca tu primer voluntariado", the button, the name "Una Mano" set across the wrap. Then the footer columns (Buscar, Favoritos, Privacidad) and the credits line.

- [ ] Steps: write the draft, lint it (0 FAIL), move it into messages, commit `feat(landing): copy for the landing page`.

### Task 4: Build the landing

**Files:**
- Create:
  - `src/features/landing/app-mock.tsx`: the app window with its search bar, 4 real result cards and the static map with projected pins in the cause colours
  - `src/features/landing/sections/*.tsx`
  - `public/landing/*.jpg`: the stand-in photographs, ≤ 250 KB each, with credits
- Modify:
  - `src/app/[locale]/page.tsx`
  - `src/app/globals.css`: the section box (`--h`), one entrance keyframe for the hero, hover lift on linked cards, and `prefers-reduced-motion`
  - `src/app/[locale]/layout.tsx`: page-type metas on the landing only, via `generateMetadata` `other`
  - `src/components/site-header.tsx`: on the landing, the "Buscar voluntariados" button on the right (nav-centre)

- [ ] Step 1: Photographs: `photos.mjs search` (Wikimedia) with 3 queries; keep 2–3 frames with one light and no readable logos; `photos.mjs fetch` into `public/landing`; `photos.mjs credits --text` for the footer.
- [ ] Step 2: Sections, using the layout from `layout-v4.md` (sections at H, a 12-column grid, splits with text on the left).
- [ ] Step 3: The skill's checks against `http://localhost:3002/es`: `copy-lint`, `consistency.mjs --widths 1440,1024,820,768,390`, `check.mjs --sizes 1440x900,1024x768,820x1180,768x1024,390x844`, `perf.mjs`, then `gate.mjs`. Fix every FAIL; record any waiver for a kit-only check (for example `motion-layer`, because we do not load the kit's `motion.js`) with its reason in `.taste-skill/waivers.json`.
- [ ] Step 4: Screenshots at 1440, 1024, 820, 768 and 390, read against the checklist in `SKILL.md` section 5.
- [ ] Step 5: Commit `feat(landing): Una Mano presentation page`.

### Task 5: Close

- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm test:integration && pnpm build`.
- [ ] Final review (fresh reviewer), then a PR with `mattpocock-skills:pr` (screenshots before/after).
- [ ] After the merge: walk through it in Chrome on preview.

**Next plan (PR 2):** polish the search (`/buscar`) and the detail page with the same rules: the result card, the filters, the header, the map and the detail page.
