<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Navigation pointers

- **Domain vocabulary** (canonical terms & ES/EN UI copy): read [`GLOSSARY.md`](./GLOSSARY.md) and [`docs/agents/domain.md`](./docs/agents/domain.md).
- **Visual design system** (colors, typography, `.btn`, `.panel`, the hands, Manito): read [`DESIGN.md`](./DESIGN.md).
- **Code review standards** (judgement-call rules for `/code-review`): read [`CODING_STANDARDS.md`](./CODING_STANDARDS.md).
- **Issue tracker & triage** (GitHub Issues on `ArgeNH/social-volunteer` via `gh` CLI): read [`docs/agents/issue-tracker.md`](./docs/agents/issue-tracker.md) and [`docs/agents/triage-labels.md`](./docs/agents/triage-labels.md).
- **AWS operations & constraints** (for any AWS/Amplify/SES/Location/Bedrock task): read [`docs/agents/aws-toolkit.md`](./docs/agents/aws-toolkit.md) and `@docs/aws-local.md`.
