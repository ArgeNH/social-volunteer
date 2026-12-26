# Coding Standards

Judgement-call rules for `/code-review`. Mechanical checks (lint, formatting, types, email template validation, banned CSS classes) are enforced automatically in `lefthook.yml` and CI.

## Domain & i18n

- Match [`GLOSSARY.md`](./GLOSSARY.md) in all user-facing copy: brand is **Una Mano**, Spanish UI uses **voluntariado** (never _oportunidad_) and **fecha / jornada** (never _sesión_ in user copy), English UI uses US spelling (`Favorites`, `organizations`).
- Keep `messages/es.json` and `messages/en.json` strictly symmetric in keys and pluralization shapes.

## Visual system ([`DESIGN.md`](./DESIGN.md))

- **One primary action per screen or card:** use `.btn-primary` for the single dominant action; pair secondary actions with `.btn-secondary` or `.btn-ghost`, and compact card/table actions with `.btn-sm`.
- **Contrast pairs:** keep `danger` text on white or inside a card — never on `pink`. `bg-pink`, `bg-sky` and `bg-plum` set the theme tokens for what they hold, so prefer tokens inside them; the exception is the home's white cards on `plum`.
- **Sentence case:** write headings, pills, and labels in normal sentence case.
- **Manito discipline:** use Manito for empty states, confirmations, 404, and welcome screens; keep it off forms, maps, and inline data errors, and at most once per screen. A cause is shown by its hand (`CauseHand`), not by Manito.
- **Icons:** use clean inline SVGs with `aria-hidden="true"` (and accessible text or `aria-label` on the button/link), never Unicode symbols (`♡`, `♥`) or emoji as UI controls.

## Security & privacy

- Never expose secrets or admin backend clients to client components or `NEXT_PUBLIC_*`.
- Keep volunteer email addresses hidden from organizations until an application is `approved`, and keep non-`verified` organizations hidden (`404`) from anonymous visitors.
- Validate all untrusted URLs (`https://` only before rendering external anchors) and all boundary inputs with Zod.
