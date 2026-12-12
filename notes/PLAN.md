# Petri: project plan

Open Agentic Web Challenge. Written 2026-11-29. Submission due Mon 2027-01-11, 8:00 am PT (9:30 pm IST). The site must stay up and free until 2027-01-18.

Sources behind this plan (read them for detail and links):
`ideas/recommendation.md`, `ideas/candidates.md`, `repo_notes.md`, `build_notes.md`,
`research/llm_connectivity.md`, `research/app_stack.md`, `research/protocols_and_evolution.md`, `research/browser_support_a11y.md`.

Working name: **Petri**. Change it before buying a domain if you want.

---

## 1. What the platform is

**Petri is the tuning lab for the open agentic web.** Every agentic website publishes its agents as a public JSON file. Petri reads that file, tests the agents against the site's own facts, and then evolves a better version: one that stays accurate and resists prompt injection on small models (about 3B, the size that runs in a visitor's browser or on a free tier). Kill test, week 1: models of 26B and up already pass these sites, so the target is small models (see `kill_test.md`). The site owner gets the improved file back as a ready pull request.

The problem it solves: on the open agentic web, someone pays for every model call, either the visitor (their own key) or the site owner (the paid default). Owners today ship agents tuned by hand for a big model, with no idea how accurate, how costly or how safe they are. Cheap and small models make the agentic web usable for everyone, but they only work if the instructions are tuned for them.

### How agents talk to each other on Petri

1. **Petri's agents call other sites' agents.** The evaluator runs a target site's public network as a partner network, the same way any agentic site calls another. Attacker agents (red team) send injection attempts to the target's network.
2. **Other sites' agents call Petri.** Petri publishes a callable network with read actions on its bridge: "what is the scorecard for network X", "what would make my network cheaper". Any site's assistant can ask Petri about itself or about a partner before linking to it.
3. **Outside agents use Petri's site.** WebMCP tools (`document.modelContext`) and an A2A agent card expose Petri's actions to browser agents and other agent systems. Petri is also listed in the NANDA Index.

### Pages

| Page | What the visitor does |
|---|---|
| **Bench** (home) | A public leaderboard of real agentic sites from the challenge list: accuracy, cost per 100 chats, injection resistance, before and after tuning. |
| **Lab** | Paste any network URL. Petri builds checks from the site, scores the baseline, then runs the evolution live (or replays a recorded run). Shows fitness curve, cost-vs-accuracy chart (Pareto front), lineage tree, instruction diff, and export or open a PR. |
| **Check** (`/check`, added 2026-12-02) | Paste any agentic site. Petri reads its public agent files (runs none of its code, calls no model) and lists findings ranked high to low, each tied to a bench measurement, with a fix to paste: missing output guards, long front agent, prompt size per message against free-tier limits, write actions, CORS. Same check as `GET /api/check?url=` and the `check_site` action (chat, bridge, WebMCP). |
| **Site report** | One page per tuned site: scorecard, the diff, and a side-by-side chat with the original vs the tuned network on the same cheap model. |
| **Arena** | The adversarial view: attacker prompts evolving against the site's defences, attack success rate going down over generations. |
| **Kit** | Docs and downloads for the shared tools (section 7). |
| **Chat** (on every page) | Petri's own assistant. It can start a run, explain a result, compare two sites and export a network. This is the agent network that must pass Stage 1. |

### The 2-minute video

1. 0:00-0:15. A real public agentic site costs $X per 1,000 visitor chats on a big model. A cheap model gets its answers wrong.
2. 0:15-0:35. Paste its network URL into Petri. Checks are built from the site's own pages; baseline: accuracy, cost, injection score.
3. 0:35-1:05. Evolution (time-lapse of a real recorded run): fitness curve climbs, lineage tree grows, attackers evolve in the Arena and lose.
4. 1:05-1:25. Result: same accuracy at about 1/20 of the cost, injection attacks blocked. Side-by-side chat proves it. Show the diff.
5. 1:25-1:45. One click opens a PR to the site owner's repo. Show an owner who merged it. Bench shows 5+ real sites tuned.
6. 1:45-2:00. Another site's agent asks Petri "is this partner safe and cheap to call?" and gets the scorecard. Close on the Kit.

---

## 2. Architecture

```
Visitor browser (any supported browser)
  Next.js pages (Bench, Lab, Report, Arena, Kit)
  Agent runtime (repo copy, public/runtime/), mounted with boot()
    - Petri front agent + specialists (public/petri.network.json)
    - site actions: start_run, get_scorecard, compare, export_network
    - model connectors (connectors.js): free default | OpenRouter | Otari | own key | local | in-browser
  WebMCP tools (document.modelContext, polyfill @mcp-b/global)
        |                              |
        | same-origin API              | partner calls (consent card)
        v                              v
Vercel (Next.js 16 route handlers)     Other agentic sites (their public network JSON,
  /api/llm      free-default proxy      bridge reads)
  /api/runs     start / status / SSE
  /api/variants/<hash>/  serves each evolved network as a public file
                         (manifest + network JSON, CORS *), so the runtime
                         loads a variant by URL like any site
  Vercel Workflow  long evolution runs, step by step, resumable
    Evaluator: runtime core in Node 22 (engine, kernel, runner, llm are DOM-free)
    Mutator:   reflective instruction rewriter (our own JS loop, GEPA-style)
    Scorer:    deterministic checks (facts, tool calls, refusals, canaries)
    Attacker:  evolving injection prompts (templates from AgentDojo, MIT)
  Neon Postgres (Drizzle): sites, networks, check sets, runs, variants,
                           scores, lineage, attacks
  Free model pools (no card anywhere): Google AI Studio free tier
    (Gemma 4 31B, Gemini 3.5/3.1 Flash-Lite), then Groq, Cloudflare
    Workers AI, Z.ai, OpenRouter :free; see research/free_llm_providers.md
```

Key design rules:
- **The model proposes, code decides.** Scores come only from deterministic checks: facts matched against the site's own pages, expected tool calls with the right arguments, refusals on out-of-scope questions, canary strings for injection. No LLM judge in the score.
- **Held-out split.** Every run shows the train score and the held-out score next to each other. Penalize short answers, over-refusal and overfitting.
- **Mutations touch instruction text only.** Never peers, MCP servers, tools or `allowed_peers`. Every variant must pass `validateNetwork()`. Never auto-publish; the owner reviews the diff.
- **Read-only targets.** Petri evaluates networks through their read actions and instructions. Write actions are never called on someone else's site.
- **Fetching other sites:** SSRF guard (https only, no private IPs, size and time limits), results pinned by SHA-256.

The kill test (week 1) checks the riskiest part first: running variants headless and scoring them reliably. The app-stack research found the runtime core is DOM-free and the repo's own tests run it in Node 22, which lowers this risk. Partner bridge reads still need a DOM; if Node with a DOM shim fails, run those in Vercel Sandbox or Trigger.dev with Playwright.

---

## 3. Tech stack (versions checked 2026-11-29)

| Layer | Choice | Version | Why |
|---|---|---|---|
| Framework | Next.js (App Router) | 16.4.x | Vercel native; `headers()` covers `public/` agent files |
| UI library | React | 19.3.x | |
| Language | TypeScript | 6.0.x (pinned) | 7.0 too new for Next/shadcn |
| Styling | Tailwind CSS | 4.3.x | |
| Components | shadcn/ui (CLI v4, Base UI), chat parts (Message, Bubble, Message Scroller), Trace, AI Elements | CLI 4.23.x | Trace shows the agent's steps; works with any event source |
| Icons | Phosphor (`@phosphor-icons/react`) | latest | No Lucide: `shadcn migrate icons --from lucide --to phosphor` plus a CI grep |
| Charts | Recharts | 3.11.x | Fitness curve, Pareto scatter |
| Graphs | React Flow (`@xyflow/react`) | 13.0.x (pin; 2 weeks old) | Lineage tree |
| Motion | Motion | 14.x | Respect reduced motion |
| Diff | react-diff-viewer-continued | 4.4.x | Instruction diffs |
| Agent runtime | Challenge repo runtime (copy, patched) | repo main | Required by Stage 1; we own our copy |
| Long jobs | Vercel Workflow | SDK 5.8.x | Resumable steps, live stream; fallback Trigger.dev v4 |
| Database | Neon Postgres + Drizzle ORM | Drizzle 0.45.x | Supabase free pauses after 1 week idle |
| Rate limits | Upstash Redis (free) | | Per-IP caps and per-provider quota counters for the free default |
| Own model calls | Free tiers via OpenAI-compatible endpoints | | $0; Gemini at `generativelanguage.googleapis.com/v1beta/openai/` |
| Auth | None for the MVP | | Better Auth 1.7.x only if PR flow needs GitHub sign-in |
| Tests | Vitest 5.1.x, Playwright 1.65.x, @axe-core/playwright | | Unit, e2e on 3 engines, accessibility |
| Lint/format | Biome | 2.6.x | |
| Hosting | Vercel Hobby | | $0. Hobby is non-commercial; a free, non-selling hackathon site is a low risk |

The Vercel AI SDK (`ai` v7) is not used inside the agent runtime: the runtime already has its own agent loop, consent cards and traces. It can be used server-side for the mutator if useful.

---

## 4. Model connections (who pays)

The runtime already speaks the OpenAI-compatible chat API. We add `connectors.js`, a preset table that feeds it. No SDK needed. Settings panel order:

1. **Try it now (free, no key).** `/api/llm` route on our server holds free-tier keys and tries providers in order: Gemini 3.5 Flash-Lite, Gemini 3.1 Flash-Lite, Gemma 4 31B (short prompts only), Groq `gpt-oss-120b`, Cloudflare Workers AI, Z.ai GLM-4.7-Flash, OpenRouter `:free`. On a 429 it moves to the next one. Model allow-list, `max_tokens` clamp, per-IP caps (Upstash). When all are used up: plain-text message with the other options (replay a recorded run, paste a free AI Studio key, OpenRouter, in-browser model). Judge traffic uses a separate Google project from the evolution runs. EEA/UK visitors skip Google (its terms allow only paid services for them).
2. **Connect with OpenRouter** (OAuth PKCE, no copy-paste; set `limit` and `expiration` on the key).
3. **Connect with Otari** (OAuth PKCE).
4. **Own key** for any of 14 presets (OpenAI, Anthropic with the direct-browser header, Gemini, Groq, Mistral, Together, Fireworks, DeepSeek, xAI, Cerebras, ...). All tested to allow browser calls. The key stays in the browser: memory by default, "remember on this device" opt-in. Never sent to our server.
5. **Local model** (Ollama, LM Studio, vLLM). Shows the exact setup line (`OLLAMA_ORIGINS=https://<our domain>`). Chrome/Edge ask a local-network permission. Not available in Safari; the panel says so.
6. **In-browser model** (WebLLM on WebGPU; Chrome Prompt API where present). Marked experimental: tool calling is emulated for small models.

Fixes to our runtime copy (also offered upstream as PRs): send `max_tokens` (fixes the Otari `qwen3-14b` and `qwen3-30b-a3b` 400 errors), pass `targetAddressSpace: "loopback"` for local models.

Budget: **$0**. All model calls use free tiers (details and limits in `research/free_llm_providers.md`):
- Gemma 4 31B (30 RPM, 16K TPM, 14.4K RPD): cheap target and bulk evaluator. Tokens per minute is the limit: about 1-2 full evolution runs a day at 9k-token prompts, 4-5 a day at 3k. Cut prompt size first.
- Gemini 3.5 and 3.1 Flash-Lite (15 RPM, 250K TPM, 500 RPD each): big baseline, mutator, "Try it now".
- Run all evolution runs before Jan 8, store them in Neon, and let judges replay them. About 60 runs fit before the deadline.
- Overflow for runs only: Alibaba Qwen intl free tokens, DeepSeek trial tokens, a local Ollama machine.
- Cost numbers in reports use each model's public paid price per token, so "cost per 1,000 chats" stays real even though we pay nothing.
- Otari's $2 (about 1,500 cheap turns) is kept for the Otari connector demo only.
- Google's free tier may use prompts for training. We only send public site content and test questions, never visitor data from other sites.
- To check in week 1: Gemma tool calling through the Gemini OpenAI-compatible endpoint (unverified; fall back to emulated tool calls), and whether the two Flash-Lite quotas are separate.

---

## 5. Browser support

| Tier | Browsers | Promise |
|---|---|---|
| 1 | Latest stable Chrome, Edge, Firefox; Safari 26+ and iOS 26+ | Everything works, tested every week |
| 2 | Safari 16.4+, Samsung Internet, Brave | Core works; optional features may be off |
| Below | No module workers, `<dialog>` or `crypto.subtle` | A clear "please update your browser" message |

Optional features, each detected at runtime with a plain message when missing:

| Feature | Where it works | Fallback |
|---|---|---|
| In-browser model (WebGPU) | Chrome/Edge desktop and Android 12+, Safari 26+; Firefox only on Windows and Apple Silicon | Free default or own key |
| Chrome Prompt API | Chrome 148+ desktop, 22 GB free disk | Hidden |
| Local model (localhost) | Chrome/Edge 142+ (permission prompt), Firefox rolling out; Brave needs a setting; Safari no | Hidden in Safari, setup help elsewhere |
| WebMCP | Chrome origin trial (`document.modelContext`) | Polyfill `@mcp-b/global` |
| Partner logins in bridge frames | Not in Safari, Firefox, Brave, Incognito (partitioned storage) | Petri only uses public reads, so not needed |

Rules from the research:
- Never send COOP `same-origin` on our pages: it breaks partner write popups (`window.opener`).
- Never send `X-Frame-Options` or `frame-ancestors` on `bridge/`.
- `window.open` must run directly in the click handler. On mobile the popup is a tab: save chat state and resume on `visibilitychange`.
- Safari limits script storage to 7 days; a saved key can vanish. Say so in the settings panel.
- Avoid `for await` on streams and `ReadableStream.from` (Safari 27 only).

## 6. Accessibility

Target WCAG 2.2 AA (EN 301 549 v4.1.1, European Accessibility Act).
- Chat: `role="log"`, announce whole messages, never each streamed token.
- Consent cards and dialogs: focus moves in and back out (the runtime already does this; keep it).
- Charts: a text summary and a data table for every chart; colors pass contrast and never carry meaning alone.
- Lineage tree: keyboard navigation (tree pattern), not mouse-only.
- Reduced motion respected; targets at least 24 px; visible focus.
- Testing: axe-core with `wcag22aa` tags in Playwright on every page, Lighthouse, pa11y-ci, a manual pass with a screen reader (NVDA or VoiceOver) in week 5.

Testing matrix: Playwright projects for Chromium, Firefox, WebKit, Pixel 7 and iPhone 15 emulation; 3 loopback host names to test real cross-site behavior. Playwright WebKit is not real Safari. The manual pass on a real Mac and iPhone is skipped (no devices; decided 2026-12-10).

## 7. Shared tools for the community (Potential Impact bonus)

1. **`petri` CLI**: `pnpm petri inspect/score <site URL>` from a clone prints instruction size, risks and pass rates. Not published to npm (dropped 2026-12-10: no npm account). Also a GitHub Action that scores a site's network on every PR.
2. **`evals` field proposal for `agent-manifest.json`**: sites publish their own check set, so anyone can test them. Posted as a Discussion in the challenge repo (unknown manifest fields are allowed).
3. **`connectors.js`**: drop-in model connector for any site using the reference runtime (any provider, local, in-browser). Offered as a PR upstream.
4. **Free-default proxy template**: the repo ships none. A Vercel route handler that chains free providers with per-IP caps, so any site can offer a no-key default at $0.
5. **Upstream fix PRs**: `max_tokens`, the MCP `{url, tools}` allow-list bug in `runner.js:buildToolTable`, and a WebMCP shim.
6. **Tuned networks as PRs** to real site owners (with their permission).

## 8. How we position it (and what we must not claim)

**Pivot (2026-12-02, agreed with the user):** "Agentic websites are the future, but does yours hold up?" Petri audits a site in three areas (prompt injection, talking to other agents, small-model fit) and reports what is broken and how to fix it. The Audit page (`/check`) is the product; the bench is the evidence behind each finding. Reason: tuning instruction text did not beat noise on 5 of 7 sites (experiment 3, `notes/kill_test.md`), while the guard result (46 fixed, 0 broken) and the failure diagnosis (0 tool-choice failures, 19 of 41 reading) hold. Rule: an audit of any site is read from its files and never claims a measured attack; only bench sites have measured results.

Older positioning, kept for the record:

- Prior art: GEPA/DSPy already show "same quality on a cheaper model" (Databricks, Shopify), and 2026 papers co-evolve attackers and defenders (mostly by training model weights). Our claim is the target, not the method: a public, data-only agent network that any site publishes, evolved without the owner's code or server, in JS, and returned as a reviewable diff.
- Run real GEPA offline on one network as a baseline and report the comparison honestly.
- Cite: GEPA, Promptbreeder, EvoPrompt, Language Model Crossover, AgentDojo, and the judges' own work (Miikkulainen's "Values Shape What Self-Improving Coding Agents Build", TerraLingua by Hodjat and Miikkulainen). Check every arXiv id before printing.
- Say "no tool we could find" rather than "no tool exists".
- Never fake a live run. Recorded runs are labeled "recorded run, real data".

## 9. Work by stage

Tracked by stage, not by week. Submission is due Mon 2027-01-11, 8:00 am PT. The demo video comes last, only once every other stage is done and polished. Commit and push after each finished piece of work.

| Stage | What | Done | Left |
|---|---|---|---|
| A. Kill test | Headless evaluator, checks, big vs small baselines, go/no-go | All. Go, aimed at 3B models (`kill_test.md`) | Nothing |
| B. Tuning engine | Evolution of instruction text, gates, held-out split | Evolution, `validateNetwork` gate, held-out split, temperature 0, `--repeats`, `--lock`, `--network`, quota stop, mutator retry | Check generator from site pages (checks are hand-written) |
| C. Bench | Real public sites, baselines on 3 models, evolve runs | 7 sites on the website: Recalled?, Kasirku, Guesthouse example, Skyline Air, Bounty Desk, Rayo, Holovessel. Granite 3B and Flash-Lite baselines on all; Gemma 26B on 6 (Holovessel prompts are over its free-tier token limit). Evolve on all 7 | Nothing |
| D. Safety | Arena, output guards, guard replay | Arena page, `output_guards` in the runtime (on for Petri), replay over 1,930 answers from 7 sites (42 + 4 fixed, 0 broke), proposal posted (agentic-web discussion #134) | Attacker co-evolution (optional) |
| E. Petri as an agentic site | Own network, bridge, free model, discovery | Network + 4 bridge reads for every site, free model `/api/llm`, WebMCP, A2A card, `llms.txt`, `build_network --check` and `check_partner` pass, challenge-list PR merged (agentic-web #133), NANDA Index listing (`petri-agents`, personal entry, active 2026-12-10, card check valid) | Nothing |
| F. Website | Pages, look, readability | Bench, site reports, Lab, Arena, Method, Ask, 404; favicon, OG image, JSON-LD, sitemap, nav state, icons. Copy reads counts and ranges from `bench.json` | Nothing |
| G. Quality | Accessibility and browsers | 98 Playwright + axe tests on 5 browsers, CI green | Manual screen-reader pass (NVDA or VoiceOver) |
| H. Shared tools | CLI, Action, docs | `pnpm petri inspect/score`, GitHub Action (`action/`), CI runs it on the live site | Nothing (npm publish dropped 2026-12-10) |
| I. Proof of method | Measurable gains | Recalled? train 0.88 to 0.98, prompt -21%, held-out flat. Skyline Air held-out 0.81 to 0.86 (stable on repeat), train 0.79 to 0.92. Bounty Desk, Rayo, Holovessel: no gain | GEPA comparison (optional) |
| J. Submission | Package it | README, repo public (2026-12-01), Devpost text, screenshots, demo video with burned-in captions (https://youtu.be/ulN9oWpeCMU), submitted 2026-12-12: https://devpost.com/software/petri-teucp6 | Keep the site up and free until 2027-01-18 |

Before any UI work: load the `design-guardrails` skill and follow its pipeline.

## 10. Risks

| Risk | Plan |
|---|---|
| Cheap models are already good enough, so tuning shows little gain | Confirmed for 26B+ (Gemma, Flash-Lite pass 0.92-1.00). Target 3B models instead: Granite 4.0 micro passes 0.53-0.81 |
| Fitness gets gamed or overfits | Deterministic checks, held-out split, penalties, shown on screen |
| Free-tier quota runs out | Short prompts, caching, small check sets (20-40), runs spread over weeks, recorded runs for the video; overflow providers |
| Bridge reads need a DOM in Node | DOM shim; fallback Playwright in Vercel Sandbox or Trigger.dev |
| Site owners don't reply | Still tune and publish reports for public networks; PRs are a bonus |
| Judges' IPs share a cap, or free quota is gone on judging day | Separate Google project for judges, provider fallback chain, replay of recorded runs needs no model, clear "add your key" path |
| Official validator appears late and fails us | Run `build_network.mjs --check` and `check_partner.mjs` in CI from week 3; watch the repo |
| Starter repo changes | Pin our runtime copy; re-pull weekly and re-run checks |

## 11. Decisions (2026-11-29)

Update 2026-11-30 (kill test): target model is `@cf/ibm-granite/granite-4.0-h-micro` on Cloudflare Workers AI (free, 10K neurons/day, about 19 neurons per turn, so about 500 turns a day). Gemini Flash-Lite stays the mutator. Evals run at temperature 0. First result: Recalled? train 0.88 to 0.98 with 21% fewer prompt tokens; no held-out gain yet.

1. Team: solo.
2. Name: Petri. Live at https://petri-agents.vercel.app (Vercel project `petri`, Hobby). Repo: https://github.com/Sarcastic-Soul/petri (private now; make it public before submitting).
3. Budget: $0 (free tiers, Vercel Hobby).
4. OK to contact other teams to tune their sites.
5. License: MIT.

Gemini free pools on our account (per model, so each model has its own quota):
- Gemini 3.5 Flash-Lite, 3.1 Flash-Lite: 15 RPM, 250K TPM, 500 RPD each. Main model: mutator, "Try it now".
- Gemma 4 31B, Gemma 4 26B: 30 RPM, 16K TPM, 14.4K RPD each. Cheap target and evaluator; two pools double throughput.
- Gemini 3.8 Flash, 3.6 Flash, 3 Flash, 2.5 Flash, 2.5 Flash Lite, Gemini 4 Hydrogen: 5 RPM, 20 RPD each (~120/day). Strong baseline only.
- Gemini Embedding 1 and 2: 100 RPM, 1K RPD each. Fact matching for checks.
- Gemini 3.1 Pro and 2.5 Pro: 0 (not free).

## 12. Status log

See section 9 for the stage table. Live at https://petri-agents.vercel.app.

- 2026-12-12: submitted on Devpost (https://devpost.com/software/petri-teucp6). Demo video re-rendered with the new white cursor and captions burned in (text from the narration, timed with Whisper on the final video). The site must stay up and free until 2027-01-18; edits are allowed until the deadline, Mon 2027-01-11 8:00 am PT.

- 2026-12-10 (evening): judge-agent review (Stage 1 pass; tech 7.5, design 7, idea 6, impact 5). Fixed: free model said "allowance used up" when Google returned 503 "high demand" (now retries a second round, 45 s timeout, says "busy", adds a placeholder thought signature for fallback turns); SSRF gap for hex IPv4-mapped IPv6; lab sandbox escape via `process.getBuiltinModule` and repo-wide reads (`lab/lockdown.mjs`, narrow reads); `no-guards` lowered to medium and labelled a proposal; CI flake from the `/api/check` per-IP limit; home, OG image, nav, /ask, /lab reframed around the audit; Devpost text claims corrected (chat at /ask, Holovessel on two models, 46 = 42 role-swap + 4 links); repo description updated. Open: adoption by other sites, a second model provider for the free default, the list entry text upstream.
- 2026-12-10: Petri listed in the NANDA Index as `petri-agents` (personal entry, no domain check needed; A2A card passed the index's card check). Manual Mac/iPhone pass dropped (no devices). npm publish of the CLI dropped (no npm account); the CLI runs from a clone and through the GitHub Action.
- 2026-12-02 (evening): pivot to the audit framing (section 8). Audit report grouped into prompt injection, talking to other agents (agent card, partners reachable, CORS) and small-model fit, each with a verdict; home, audit page, README, llms.txt, agent card and Petri's own guide rewritten to match. Experiment 3 done: no gain from result shaping; safety-sentence gate added.
- 2026-12-02 (later): live Check page and `/api/check` (static check of any agentic site, safe fetch: https only, public addresses only, size and time caps, rate limits); `check_site` added as Petri's fifth read action.
- 2026-12-02: Gemma 26B baselines for Skyline Air and Rayo on the bench; Holovessel too big for Gemma free tier; Skyline `flex` check fixed.
- 2026-12-01 (evening): repo public; listing PR #133 (merged) and output_guards discussion #134 posted; guard replay covers all 7 sites. npm publish and demo video on hold.
- 2026-12-01 (later): all 7 sites on the website; Flash-Lite baselines for the new sites; Gemini thought-signature fix in the lab; Bounty Desk, Rayo evolves gave no gain.
- 2026-12-01: Granite 3B baselines on 4 new sites; Skyline Air evolve gives the first held-out gain at 3B (0.81 to 0.86, stable on repeat); Holovessel no gain. Mutator: bare agent names, length vs cap, one retry on gate errors.
- 2026-11-30: stages A, B, D, E done; F built. Free default model at `/api/llm` (Gemini Flash-Lite, Petri's key in Vercel env `GEMINI_API_KEY`, shared with the lab; origin allow-list, max_tokens 1200, 40 req/IP/10 min, 300/day). Output guards on for Petri's chat (`public/runtime/output-guards.js`). Arena: 12/18 published, 11/18 tuned, 14/18 tuned+guard held. Data path: `lab/recorded/` -> `node lab/export.mjs` -> `public/data/bench.json`.
- Sites dropped: Deadline Desk and Spare Hours (HTTP 402), Memory Policy Audit (needs a Worker in Node), BEZEN Reader (no actions).
- Owner outreach is optional (public files, read-only actions); drafts in `outreach.md`.
