# App stack research for "Petri" (as of 2026-11-29)

Versions and dates come from the npm registry (queried today, `https://registry.npmjs.org/<pkg>`) and the docs pages linked below. "Unchecked" means I did not confirm it today.

## 1. Recommended stack

| Layer | Choice | Version (date) | Why |
|---|---|---|---|
| Framework | Next.js (App Router, Turbopack) | 16.4.6 (2026-11-09); 16.4.0 was 2026-10-06 | Vercel-native. Turbopack is the default bundler. `create-next-app` now turns Cache Components on. |
| UI library | React | 19.3.1 (2026-10-14); 19.3.0 was 2026-09-09 | Ships with Next 16.4. Stable `<ViewTransition>`, Fragment refs. |
| Language | TypeScript | 6.0.3 (2026-04-16) pinned. 7.0.2 (2026-07-08) is latest. | TS 7 is new. I did not check Next/shadcn support for it. Try 7, fall back to 6.0.3. |
| Node | 24.x (Vercel also has 22.x and 26.x, 26 is default) | n/a | Runtime scripts need Node 22+. Vitest 5 needs 22.12+. |
| Styling | Tailwind CSS | 4.3.5 (2026-11-06); 4.3.0 was 2026-05-08 | CSS-first config. shadcn targets it. |
| Components | shadcn/ui CLI | 4.23.1 (2026-11-25); v4.0.0 was 2026-03-06 | Base UI is the default base since July 2026. Use `-b radix` if you want Radix. |
| Chat/trace UI | shadcn Message Scroller, Message, Bubble, Marker + Trace + Code Block | Trace and AI Elements: Oct 2026. Chat parts: Jun 2026. | Source copied into repo. No AI SDK needed (see section 3). |
| Icons | `@phosphor-icons/react` | 2.1.10 (2025-05-22) | shadcn supports Phosphor natively. Use `migrate icons`. |
| Charts | Recharts via shadcn `chart` | 3.11.3 (2026-11-29) | shadcn chart wrapper is written for Recharts v3. Fitness curve and Pareto scatter. |
| Graph | `@xyflow/react` (React Flow) | 13.0.3 (2026-11-23); 13.0.0 was 2026-11-16 | Lineage tree. v13 is 2 weeks old. Read its migration page first. |
| Motion | `motion` (`motion/react`) | 14.14.0 (2026-11-13) | v14 has no breaking changes for React. Not `framer-motion`. |
| Diff view | `react-diff-viewer-continued` | 4.4.0 (2026-07-14) | Small, React 19 peer OK, split view. Skip Monaco (heavy). |
| Background jobs | Vercel Workflow (`workflow` SDK) | 5.8.0 (2026-11-24); v5.0.0 was 2026-09-30 | Same platform, free on Hobby (50k events/mo), no run time limit. |
| Eval executor | Runtime `Engine` in Node (no browser) | Node 22+ | Runtime core has no DOM need. No Chromium. See section 4. |
| Browser fallback | Trigger.dev v4 (Playwright extension) or Vercel Sandbox | `@trigger.dev/sdk` 4.8.10; `@vercel/sandbox` 5.0.0 | Only if we must run a real DOM. |
| Database | Neon Postgres via Vercel Marketplace | driver `@neondatabase/serverless` 1.2.2 or `pg` | No inactivity pause on Free. Vercel Postgres is gone; Neon replaced it. |
| ORM | Drizzle ORM + drizzle-kit | 0.45.4 (2026-10-08) / 0.31.11. v1 is only on the `rc` tag (1.0.0-rc.6, 2026-11-20). | Stay on stable `latest`. |
| Live updates | Workflow stream -> SSE route handler, plus TanStack Query polling | `@tanstack/react-query` 5.108.4 | No extra vendor. Pusher/Ably/Supabase Realtime not needed. |
| Auth | None for MVP. If needed: Better Auth | 1.7.29 (2026-11-28) | Auth.js is now under Better Auth and v5 never left beta. |
| Unit tests | Vitest | 5.1.2 (2026-11-25); v5.0.0 was 2026-09-03 | Fast. Plus `node:test` + repo `ScriptedModel` for runtime tests. |
| E2E | Playwright | 1.65.1 (2026-11-13) | Verify CORS/CSP headers and the mounted runtime. |
| Lint/format | Biome | 2.6.9 (2026-11-24) | One tool. `next lint` was removed in Next 16, so ESLint is no longer the default. |

Short version: Next 16.4 + shadcn (Base UI, Phosphor) + Recharts 3 + React Flow 13 + Neon/Drizzle + Vercel Workflow. Run evals by importing the repo runtime in Node. Skip auth, skip assistant-ui/CopilotKit.

## 2. Next.js, React, serving agent files with headers

Findings:
- Next.js 16.4 post (2026-10-06): Cache Components is now "recommended for every app" and becomes the default in Next 17. New apps from `create-next-app` have `cacheComponents` on. New in 16.4: `ensureStatic`, `navigation()`/`prefetch()` APIs, smaller Turbopack cache, lazy server HMR. https://nextjs.org/blog/next-16-4
- Cache Components in plain words: pages stream a static shell plus dynamic parts. Dynamic reads (DB, `cookies()`) must sit under `<Suspense>`. Use `'use cache'` + `cacheLife()` for the slow, shared data (e.g. finished-run summaries). Live run pages stay dynamic. If it slows us down, `cacheComponents: false` in `next.config.ts` still works (unchecked on 16.4; the blog calls it a flag).
- Turbopack is the default for `dev` and `build` since 16.0 (2025-10-22). https://nextjs.org/blog/next-16
- `middleware.ts` is now `proxy.ts`, runs on Node.js by default. Without a `matcher` it runs on every request including `public/` files. Use `matcher` to leave the agent files alone. Codemod: `npx @next/codemod@canary middleware-to-proxy .` https://nextjs.org/docs/app/api-reference/file-conventions/proxy
- React 19.3 (2026-09-09): stable `<ViewTransition>`, Fragment refs, `browser()` API, Trusted Types support. Useful because the runtime wants `require-trusted-types-for 'script'`. https://react.dev/blog/2026/09/09/react-19-3
- Node on Vercel: 22.x, 24.x, 26.x (default). https://vercel.com/docs/functions/runtimes/node-js/node-js-versions

How to serve the static agent files with custom CORS/CSP:
- Put them in `public/`. `headers()` in `next.config.ts` is checked before the filesystem, so it also covers `public/` files. Docs say: "Headers are checked before the filesystem which includes pages and /public files." https://nextjs.org/docs/app/api-reference/config/next-config-js/headers
- If two rules set the same header on one path, the later rule wins. So put the narrow `sandbox-worker.js` rule last.
- Execution order: next.config `headers` -> `redirects` -> proxy -> rewrites -> files. So `proxy.ts` cannot undo headers and is not needed for this.
- `vercel.json` `headers` also works on static files (same `source`/`headers` shape). https://vercel.com/docs/project-configuration/vercel-json
- Recommendation: use `next.config.ts` only. One place, and `next dev`/`next start` send the same headers, so Playwright can test them in CI. Do not set the same header in both files.

Sketch (from repo notes in `repo_notes.md` section 1; test each pattern, I did not run it):

```ts
// next.config.ts
const cors = [{ key: "Access-Control-Allow-Origin", value: "*" }];
export default {
  async headers() {
    return [
      { source: "/agent-manifest.json", headers: cors },
      { source: "/links.json", headers: cors },
      { source: "/agent-mcp.json", headers: cors },
      { source: "/:file(.+\\.network\\.json)", headers: cors },
      { source: "/.well-known/:path*", headers: cors },
      { source: "/runtime/sandbox-worker.js", headers: [{
        key: "Content-Security-Policy",
        value: "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'" }] },
    ];
  },
};
```

Gotchas:
- Never add a global `X-Frame-Options` or `frame-ancestors` (common "security header" defaults). The `bridge/` page must stay frameable.
- If you add a page-wide CSP, give it to page routes only (or put the worker rule last), and add the LLM router and partner origins to `connect-src` and `frame-src`.
- Next sets `immutable` cache only on hashed assets. Agent JSON in `public/` is revalidated; set `Cache-Control: public, max-age=0, must-revalidate` explicitly so evolved networks show up fast (unchecked default).
- Vercel preview URLs are behind Deployment Protection by default (from memory, unchecked today). Partners and judges must use the production domain.
- Petri-generated candidate networks are runtime data, not build-time files. Serve them from a Route Handler (CORS `*`) or Vercel Blob (`@vercel/blob` 2.9.0), not from `public/`.

## 3. UI kit: Tailwind, shadcn, chat/trace components

Findings:
- Tailwind v4.3 (2026-05-08): scrollbar styling, logical properties, more. No v5 news. Tailwind Labs joined Shopify on 2026-09-09. https://tailwindcss.com/blog
- shadcn changelog 2026: CLI v4 (March), `shadcn preset` commands (April), chat components (June), Base UI default (July), Questionnaire in `@shadcn/react` (Aug), Trace + Code Block + AI Elements (Oct). https://ui.shadcn.com/docs/changelog
- CLI v4 (2026-03): `init --preset <code>`, `--base radix|base`, `--template next`, `--dry-run`, `--diff`, `shadcn info`, `shadcn docs`, `registry:base`, `registry:font`. https://ui.shadcn.com/docs/changelog/2026-03-cli-v4
- A preset code (e.g. `b5owWMfJ8l`) holds style, base color, theme, chart color, icon library, fonts, radius, menu. Commands: `preset decode|resolve|url|open`. Design one on https://ui.shadcn.com/create, then `shadcn init --preset <code>`. https://ui.shadcn.com/docs/changelog/2026-04-preset-commands
- `shadcn apply <preset>` applies a preset to an existing project (`--only theme|font`). https://ui.shadcn.com/docs/cli
- Base UI is the default since July 2026. Radix is "not being deprecated"; use `shadcn init -b radix`. `asChild` becomes `render` on Base UI. https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default
- Chat components (June 2026): MessageScroller (anchoring, auto-follow while streaming, prepend history, jump-to-message), Message, Bubble, Marker (status rows, tool activity, date breaks), Attachment. They do not own state or transport. Demo uses `useChat`, but nothing requires it. https://ui.shadcn.com/docs/changelog/2026-06-chat-components
- `@shadcn/react` 0.3.1 (2026-08-31): unstyled headless primitives (`message-scroller`, Questionnaire). Needs React >= 19.
- Trace (Oct 2026): `Trace`, `TraceLine` (`status`: running/error/pending), `TraceIcon`, `TraceTitle`, `TraceDescription`, `TraceCollapsible*`. API is only layout props, no AI SDK types. A span from `engine.trace` maps cleanly to one `TraceLine`, nested for children. Install: `shadcn add trace`. https://ui.shadcn.com/docs/components/trace
- shadcn AI Elements (Oct 2026): 21 copy-in patterns (Chain of Thought, Message, Prompt Input, Tool, Terminal, Stack Trace, Test Results, Task, Plan...). Vercel's separate "AI Elements" site says it "will be deprecated at the end of November 2026" and moves to shadcn. https://ui.shadcn.com/docs/changelog/2026-10-ai-elements , https://elements.ai-sdk.dev/
- 21st.dev Agent Elements: MIT, about 22-26 components, installs through shadcn registry URLs, needs React 19 + Tailwind 4. Tool cards, input bar, model picker. https://agent-elements.21st.dev/docs
- assistant-ui 0.15.38: thread + composer plus a runtime. Runtimes: AI SDK, LangGraph, AG-UI, "your own server". https://www.assistant-ui.com/docs
- CopilotKit 1.90.2 and `@ag-ui/client` 1.0.5. AG-UI is an event protocol over HTTP/WebSocket, usable without a framework. https://docs.ag-ui.com/introduction

Fit with the vanilla runtime (my judgment):
- Two ways to show the runtime. (A) Mount it with `boot()` in a ref'd `<div>` for the "try this network" panel. Cheap, and it is the exact conformance surface. (B) Import `Engine` and `TraceBus` from `runtime/index.js` and render events ourselves. Needed for side-by-side runs and trace views.
- For (B) use shadcn Message Scroller + Message + Bubble + Marker + Trace. They are pure UI, so they fit any event source.
- Skip assistant-ui, CopilotKit and AG-UI. They expect an agent backend that speaks their protocol. We would write an adapter around `Engine` hooks (`onAnswerDelta`, `streamTurn()`) for no gain.
- Skip 21st Agent Elements. It overlaps shadcn's own set.
- Do not import AI SDK types in UI code. Shape our own `RunEvent` type.

Icons (Lucide is banned):
- shadcn supports `lucide, tabler, hugeicons, phosphor, remixicon, radix` through `iconLibrary` in `components.json`. https://ui.shadcn.com/docs/cli
- Fastest path: pick Phosphor in shadcn/create, then `shadcn init --preset <code>`. Or after init: `pnpm dlx shadcn@latest migrate icons --from lucide --to phosphor --yes`. It rewrites imports in `ui/`, installs Phosphor, and sets `iconLibrary`. Icons with no match are left and listed.
- Heroicons 2.2.0 (2024-11-18) is not in shadcn's list. Phosphor is simpler.
- Guard: add a CI grep or a Biome `noRestrictedImports` rule for `lucide-react`. Copied registry items (Trace, chat parts) may still pull one in.
- `@phosphor-icons/react` 2.1.10 has not been updated since 2025-05. It is stable. For Server Components, check the docs for the `/dist/ssr` import path (unchecked).

## 4. Charts, graphs, diff, motion

- Recharts 3.11.3 (3.0.0 was 2025-06-23). shadcn `chart` uses v3: `ChartContainer` needs a height/aspect class, tokens are `var(--chart-1)` (not `hsl(var(--chart-1))`). https://ui.shadcn.com/docs/components/radix/chart
  - Fitness curve: `LineChart`, one line per island/run.
  - Cost vs accuracy: `ScatterChart`, plus a second `Line`/step series for the Pareto front (compute the front in code).
- React Flow `@xyflow/react` 13.0.3. v13 breaking changes: `applyNodeChanges` gone (use `changes.applyTo()`), `useStore` removed, `colorMode` prop removed, no UMD, React 18+. Parent nodes no longer need to come first. https://reactflow.dev/learn/troubleshooting/migrate-to-v13 . Lineage tree needs a layout lib (dagre or elkjs; versions unchecked). v13 is very new, so if a tutorial breaks, follow the migration page or pin the last 12.x.
- Motion 14.14.0: import from `motion/react`. https://motion.dev/docs/react-upgrade-guide
- Diff: `react-diff-viewer-continued` 4.4.0 for read-only side by side. `@codemirror/merge` 6.13.0 if we need editable merge. Monaco (`@monaco-editor/react` 4.7.0) is heavy and loads from a CDN by default, which fights a strict CSP. Skip it.
  - For network JSON, pretty-print with stable key order, then diff text. Add a small structural summary on top: agents added/removed, instruction text changed, tools changed. That reads better than a raw diff.
- Not needed: visx 4.0.0 (2026-06-11), ECharts 6.1.0 (2026-05-19). Fine fallbacks only.

## 5. Backend and long runs on Vercel

Key finding (checked in the cloned repo, `skills/agentify-website/runtime/`): the runtime core (`engine.js`, `kernel.js`, `runner.js`, `llm.js`, `mcp.js`, `trace.js`) only touches `location`/`localStorage` behind `typeof` guards. The repo's own test template imports `runAgent`, `buildToolTable`, `TraceBus` in plain Node 22 with a `ScriptedModel`. So **evals can run headless in a Node function. No Chromium.** Limits: `website_*` site actions and the bridge need a DOM. Evaluate networks that use MCP or no site actions, or mock the actions.

Vercel limits (all with Fluid compute, on by default):
- Function max duration: Hobby 300s. Pro 800s, 1800s extended (beta). Memory Hobby 2 GB/1 vCPU, Pro up to 4 GB. Bundle 250 MB. https://vercel.com/docs/functions/configuring-functions/duration , https://vercel.com/docs/functions/limitations
- Runtime caps one visitor turn at 90s, so one eval case fits well in one step.
- Vercel Workflow: GA since about 2026-04-16 per Vercel's blog (third-party date); Workflow SDK 5 called production-ready in the 2026-11-06..13 community digest. `'use workflow'` / `'use step'`, retries, sleeps, hooks. No run duration limit. Step time follows function limits. Hobby: 50,000 events and 1 GB written per month. Limits per run: 10,000 steps, 25,000 events. A normal step is about 3 events, so Hobby gives roughly 16k steps a month. Batch several cases per step to save events. https://vercel.com/docs/workflows , https://vercel.com/docs/workflows/pricing , https://vercel.com/blog/a-new-programming-model-for-durable-execution
- Live logs: `getWritable()` inside a step writes chunks. A route handler returns `run.readable`, or `getRun(id).getReadable({ startIndex })` to resume after a reconnect. https://workflow-sdk.dev/docs/foundations/streaming
- Vercel Queues: beta, all plans, `@vercel/queue` 0.11.0. Workflow already uses it. Skip direct use. https://vercel.com/docs/queues
- Vercel Schedules: beta, replaces Cron. Hobby can run every 15 minutes. Good for a nightly re-run. https://vercel.com/docs/schedules
- Vercel Daemons: beta. Hobby gets 5 Active CPU-hours and 420 GB-hours a month, production only, needs a Dockerfile, no inbound traffic. Possible always-on worker. https://vercel.com/docs/daemons/limits
- Vercel Sandbox: `@vercel/sandbox` 5.0.0. Firecracker microVM, full Linux. Hobby: 10 concurrent, 4 vCPU/8 GB, 45 min per session, 5 Active CPU-hours a month, creation pauses when quota is used up. Good home for real Chrome. https://vercel.com/docs/sandbox/pricing
- Headless Chrome in a function: `puppeteer-core` + `@sparticuz/chromium` 158.0.0 (2026-11-24). The Chromium binary counts toward 250 MB (large functions beta allows 5 GB, or use `chromium-min`). Wants 1.6 GB+ memory. Vercel's doc shows puppeteer-core, not Playwright. Add both to `serverExternalPackages`. https://vercel.com/docs/functions/limitations
- Inngest 4.27.0: Free 50k executions/mo, 5 concurrent steps. https://www.inngest.com/pricing
- Trigger.dev 4.8.10: Free $5 monthly credit, 20 concurrent runs, no max run duration, `playwright()` build extension (Chromium default). Runs on their infra, so Vercel limits do not apply. https://trigger.dev/pricing , https://trigger.dev/docs/config/extensions/playwright
- Fly.io / Railway / Modal: not researched. Only worth it if Trigger.dev and Sandbox both fail.

Recommendation:
1. Default: Workflow steps that run `Engine` headless in Node. Cases per step, results into Postgres, progress via Workflow stream.
2. Who pays for tokens: in BYOK mode the visitor's browser should run the loop (Engine in a Web Worker) and POST results to our API. The server-side loop would use a publisher key, which must have hard caps (see risks).
3. Real browser needed: Trigger.dev v4 with Playwright, or Vercel Sandbox. Not `@sparticuz/chromium` unless we like fighting 250 MB.

## 6. Database and realtime

- Vercel Postgres is gone. Existing DBs moved to Neon in Dec 2024. New projects pick from the Marketplace: Neon, Prisma Postgres, Supabase, Aurora. https://vercel.com/docs/postgres
- Neon Free: 100 CU-hours per project per month, scale to zero after 5 min (cannot turn off), 1 GB per project, 5 GB egress, 10 branches, no pause for inactivity, pooling up to 10,000 connections. Over CU-hours or egress: compute suspends until next period. Over 1 GB: writes blocked. Neon is now "from Databricks". https://neon.com/pricing
- Supabase Free: 2 active projects, 500 MB, **paused after 1 week of inactivity**, Realtime 200 concurrent / 2M messages a month. https://supabase.com/pricing . The challenge needs the site alive to 2027-01-18, so a pause is a real risk.
- Turso: Marketplace native, `@libsql/client` 0.18.0. Free-tier numbers conflict across sources. SQLite makes JSONB queries on run data harder. Skip.
- Drizzle: `latest` is 0.45.4 (2026-10-08). `rc` is 1.0.0-rc.6 (2026-11-20). Docs page for releases is stale. Use 0.45.4 + drizzle-kit 0.31.11. Better Auth accepts both lines. https://www.npmjs.com/package/drizzle-orm
- Pooling on Fluid compute: create a `pg` Pool once at module level and pass it to `attachDatabasePool` from `@vercel/functions` 3.12.0. Do not set pool max to 1. https://vercel.com/kb/guide/efficiently-manage-database-connection-pools-with-fluid-compute
- Suggested tables: `sites`, `networks` (JSONB + hash), `candidates` (parent_id, generation, network_id), `runs`, `eval_cases`, `results` (fitness, cost, latency), `events` (run_id, seq, type, payload JSONB). Lineage = `parent_id` links. Pareto and fitness curve are queries over `results`.
- Realtime: Route Handler streams Workflow chunks as SSE for the live log; dashboards refetch with TanStack Query every few seconds. No Pusher/Ably. Supabase Realtime only if we choose Supabase.

## 7. Auth

- Probably not needed. Everything Petri reads is public JSON, and visitors bring their own key.
- If we want "open a PR on the site owner's repo": Better Auth 1.7.29 (peers: Next 14-16, Drizzle 0.45.2+ or 1.0 rc) with the GitHub social provider. Auth.js joined Better Auth. Auth.js v5 is still beta (`5.0.0-beta.32`, 2026-07-20); `latest` is 4.24.15. New projects are pointed to Better Auth. https://better-auth.com/blog/authjs-joins-better-auth , https://github.com/nextauthjs/next-auth/discussions/13252
- Cheaper for a hackathon: generate a patch or a "copy this JSON" button, and skip sign-in.

## 8. Testing and quality

- Vitest 5.1.2: v5.0.0 on 2026-09-03. Needs Vite 6.4+ and Node 22.12+. Mock history clears by default; async assertions without `await` now fail. Some ecosystem pools were still on v4 at launch. https://v5.cn.vitest.dev/blog/vitest-5 (mirror of the official post)
- Playwright 1.65.1 (next is 1.66 alpha). Test: CORS `*` on the 6 public files, worker CSP string, no frame blocking on `/bridge/`, runtime mounts and a mock-model turn answers.
- Repo checks to wire into CI: `node skills/agentify-website/scripts/build_network.mjs <hocon> --check`, `serve_site.mjs`, `check_partner.mjs`.
- Runtime logic tests: copy the repo's `scripted_model.mjs` and use `node --test`. Zero LLM cost, deterministic. Good for fitness-function tests.
- Lint: Next 16 removed `next lint`, and `next build` no longer lints. Choose Biome 2.6.9 (`biome check`) or ESLint 10.16.0 with `eslint-config-next` 16.4.6 (peer `eslint >=9`). I pick Biome for speed, plus `tsc --noEmit`. Cost: fewer Next/React-hooks rules (unchecked how many). https://nextjs.org/docs/app/api-reference/config/eslint

## 9. Risks and gotchas

1. React Flow 13.0 is 2 weeks old, TypeScript 7 is 5 months old, Vitest 5 is 3 months old. Newest-version bugs and outdated tutorials. Pin exact versions in the lockfile.
2. Cache Components changes how data code must be written (Suspense around dynamic reads). Budget time, or turn it off.
3. Workflow event budget on Hobby: 50k events a month. A big evolution run (population x tasks x generations) can burn it. Batch cases per step, and count events in the plan.
4. Hobby caps: functions 300s, Sandbox 45-minute sessions and a hard quota stop, Daemons quota stop. Pro is not expensive but needs a card. Vercel Hobby terms say personal, non-commercial use only. A free hackathon entry is probably fine, prize money is a grey area (no Vercel ruling found). https://vercel.com/docs/limits/fair-use-guidelines
5. Our own LLM key on the server: judges can drain it. Needs per-IP limits, model allow-list, `max_tokens`, daily cap, plain-text 429 (repo notes section 3). The runtime never sends `max_tokens` itself. User balance is $2.
6. Server-side fetching of other sites' JSON (SSRF): allow `https` only, block private/loopback IPs, cap response size (the runtime limits instructions to 5000 characters per agent anyway), set a timeout.
7. Evals that need `website_*` actions or the bridge cannot run in headless Node. Say so in the UI, or mock them.
8. Runtime limits still hold in server runs: 4 partner calls, 24 agent calls, 90s per turn. Fitness must not punish a network for hitting them.
9. Supabase pauses idle free projects after a week. Neon scales to zero (a cold start of a second or so on first query), so keep a cheap keep-warm read and a cached landing page.
10. Pasted registry code (Trace, chat parts, AI Elements) may import Lucide or AI SDK types. Run the grep guard.
11. Do not copy `middleware.ts` snippets from older tutorials. It is `proxy.ts` now. A `proxy.ts` without a `matcher` runs on `public/` files too.
12. Next 16.3 had a security release scheduled 2026-08-26 (blog index). Stay on 16.4.6 or newer.
13. Playwright/Chromium in a Vercel function: 250 MB bundle, 1.6 GB memory, cold-start download with `chromium-min`. Prefer headless Node, Trigger.dev or Sandbox.
14. Shadcn Base UI vs Radix: tutorials from before July 2026 use Radix and `asChild`. Choose once at init and stay.
