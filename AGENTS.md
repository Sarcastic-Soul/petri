<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project rules (Petri)

- Plan and research live in `notes/` (`notes/PLAN.md` is the source of truth).
- All model calls use free tiers only ($0 budget). See `notes/research/free_llm_providers.md`.
- Before any UI work, load the `design-guardrails` skill. Phosphor icons only, never Lucide. No blue/purple gradients.
- Package manager: pnpm. Lint and format: Biome. Run `pnpm lint` and `pnpm build` before claiming a change works.
- Never commit `.env*` files or API keys.
