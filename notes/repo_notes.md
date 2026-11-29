# Starter repo notes (agentic-web)

Source: shallow clone of main, HEAD `90d561d` (PR #102, Nov 26). A bit older than the Nov 27-28 items in `hackathon_details.md`.
Clone path: `/tmp/claude-1000/-home-anish-kumar-Code-Hackathons-Devpost-openagenticweb2026/77e43b1a-b22b-4996-8efa-b0d9e7098266/scratchpad/agentic-web`
All paths below are relative to that clone. Runtime = `skills/agentify-website/runtime/`. Scripts = `skills/agentify-website/scripts/`.
Nothing was run. This file only adds to `hackathon_details.md`, `build_notes.md`, `spec.md`. Skipped: `references/linking.md`, `references/network_design.md`.

## 0. What the repo is

- Static site + `agent-manifest.json` + `<network>.network.json` (built from `<network>.hocon`) + a browser runtime + chat UI + BYOK panel.
- Runtime is a patched copy of nsdeploy (commit `53a787c`, 2026-11-11). Protocol name is still `nsdeploy`. Files: `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json`. Action protocol string: `nsdeploy-actions-v1`. Link protocol: `nsdeploy-link/v1`.
- Spec MVP Profile 0.3 (0.2 also accepted) (`README.md` FAQ).
- Official validation script is NOT in the repo. `README.md` Testing: "A validation script will be in this repo before the challenge deadline." Use the 3 scripts below until then.
- Repo `tests/` test the skill's own runtime and scripts (Chrome CDP linking harness, mocks for Otari and OpenRouter). They are not a submission checker. Useful as examples only.
- `SECURITY.md` is a generic template (private GitHub advisories). Nothing to build from.
- Nothing in the repo about judging. Listing = PR adding a row to `docs/agentic_websites.md` (about 29 community sites now).

## 1. Files a conforming site serves

Output layout (`references/bundle_and_hosting.md`, example `examples/guesthouse_agentified/`):

- `index.html` (+ own pages), `site.js`, `site-actions.js`, `chat-follow.js` (optional glue).
- `agent-manifest.json`
- `<network>.hocon` (source) and `<network>.network.json` (built, resolved).
- `links.json` (`{"version":1,"networks":{"<network>":{}}}`).
- `agent-mcp.json` (generated; `agent_mcp.available:false` for static sites).
- `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json` (generated).
- `bridge/action-bridge.html`, `bridge/agent-manifest.json`, `bridge/bridge-actions.js` (+ `write-window.js` if sharing writes).
- `runtime/` full copy, including `generated/` (`graph.gen.mjs`, `validation.gen.mjs`, `sly_data.gen.mjs`) and `sandbox-worker.js`.
- Optional: `coded_tools.bundle` (self-contained ES module, SRI `integrity`), `site-content.json` (live URL mode).

Headers (`bundle_and_hosting.md`, `scripts/serve_site.mjs`):

- `Access-Control-Allow-Origin: *` on `agent-manifest.json`, `<network>.network.json`, `links.json`, `agent-mcp.json`, both `.well-known` files.
- `runtime/sandbox-worker.js` must carry `Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'`. Without it the worker refuses to run coded tools (`sandbox-worker.js`: "coded-tool sandbox requires a Content-Security-Policy without 'unsafe-eval'").
- Never send `X-Frame-Options` or `frame-ancestors` on `bridge/`. Bridge needs no CORS header.
- If you set a page CSP: add the LLM router to `connect-src`; add each partner origin to `connect-src` AND `frame-src` (bridge iframe). Trusted Types: `require-trusted-types-for 'script'; trusted-types agentify-website`. Import `trustedHtml` from `runtime/trusted-types.js` with no `?v=` query.
- Netlify `_headers` and Apache `.htaccess` snippets are in `bundle_and_hosting.md`. GitHub Pages cannot set headers, so no worker CSP there (coded tools will not run; plain sites work).

`agent-manifest.json` fields (`templates/agent-manifest.json`, built-in checks in `scripts/build_network.mjs`):

- `brand`, `theme.primary`.
- `networks[]`: `name`, `front_man`, `hocon`, `description`, `tags`, `sample_queries`. Engine uses only `networks[0]` as top network (`engine.js:loadTop`). Peers must match by last URL segment against `networks[]` or fail closed.
- `llm_router{base_url, mock, byok_router, publisher_funded}`. `byok_router` required.
- `allowed_peers[]` (exact origins), `peer_policy{mode, deny_origins, note}` (`"open"` = warning).
- `agent_mcp{protocol, network, front_man, available, reason}`.
- `linking{protocol, exports[{network, front_man, aliases, url}], imports, link_updates{mode}}`. Required.
- `deployment{mode:"static", self_contained_runtime, browser_mock, direct_byok, direct_mcp_requires_cors, public_mcp_facade}`.
- `actions{version:1, module, bridge:"./bridge/action-bridge.html", agentTools[]}` + optional `pages`, `hostPage`, `catalog`, `modules`, `callerOrigins`.
- Optional `coded_tools{bundle, integrity}`. Unknown fields allowed.
- Example: guesthouse `allowed_peers` = `http://localhost:8081`, `http://[::1]:8083`; exports 1 network; `link_updates.mode: "browser-local"`.

## 2. Build script checks (`scripts/build_network.mjs`)

Flags: `<site>/<network>.hocon [--manifest] [--runtime] [--out] [--check] [--max-instructions 5000]`. Exit 1 on errors. `--check` fails on stale generated files. Mentions `--action-refresh` (rebuild source-form fingerprints).
Writes: `.network.json`, `agent-mcp.json`, two `.well-known` files, `bridge/action-bridge.html`, `bridge/agent-manifest.json`.

Errors:
- `include` or `${...}` substitution; leftover `<...>` or `TODO`; `demo_mode`.
- Agent without model (`llm_config.model_name`); runtime would send `mock-1`.
- Nested `{placeholder}` in replacement strings.
- Toolbox/class tools ("cannot run in a static browser bundle").
- Instructions over 5000 chars after expansion (runtime adds about 2000 more).
- Missing `function.description`; `website_*` listed in `tools`.
- `deployment.mode` not `static`; no `byok_router`; `publisher_funded` with `byok_router == base_url`.
- Manifest missing `linking` or `agent_mcp`; `actions.bridge` not exact.
- Partner URL: not full URL, not ending in network name, http except loopback, duplicates, tool-name collisions, no `link_labels` entry, origin not in `allowed_peers`.

Warnings: AAOSA used; no `cruse` block; empty `sample_queries`; `peer_policy` open; `link_slots`.

Other scripts:
- `serve_site.mjs <folder> [--host 127.0.0.1] [--port 8080] [--open-as <host>] [--log file.jsonl]`. CORS `*` only on public files, plus worker CSP. Request log as JSONL.
- `check_partner.mjs <partner network URL> [--origin <caller origin>]`. Checks CORS, validation, bridge; prints what to add. Run it against every partner before submitting.
- Run all with Node 22+. Test 3 linked sites on 3 host names (`127.0.0.1`, `localhost`, `[::1]`) because dev cookie mirror shares the key across ports on one host (`README.md`).

## 3. LLM providers, Otari, cost

Files: `llm.js`, `byok.js`, `otari-connect.js`, `openrouter-connect.js`, `docs/providers/{otari,providers}.md`.

Otari:
- Hosted base `https://api.otari.ai/api/v1`. EU keys (`otk_v1_eu_...`) use `https://eu.api.otari.ai/api/v1`. Wrong region = HTTP 421. Plain `/v1` = 404 (shows as CORS error). Keys start `otk_`.
- Default model `alibaba/qwen3.8-flash`.
- BROKEN models: `alibaba/qwen3-14b`, `alibaba/qwen3-30b-a3b` fail every call with `LLM HTTP 400: This model's maximum context length is 40960 tokens. However, you requested 40960 output tokens ...`. Runtime sends no `max_tokens`; panel has no field for it.
- "Connect with Otari" = OAuth + PKCE (`otari-connect.js`). Site origin is the client ID (no registration). Consent screen suggests $5 limit, 30-day expiry (visitor may change). One key per site, named after host (`someone.github.io (OAuth)`). Works only on https or localhost/127.0.0.1. Button hidden inside frames. Panel auto-fills model and region URL.
- Vouchers: README says first 100 hackathon registrants get free credits. Sign up at otari.ai, redeem the code shared with registered participants at `https://otari.ai/dashboard#/organization/billing`. Help: Mozilla OSAI Discord `#otari-ai`, role `agentic-hackathon`. Repo gives NO amount and says nothing about what happens without a voucher. User has $2.00, no voucher redeemed: redeem it first; keep model cheap (qwen3.8-flash) and cap calls.
- Self-host option: Docker `mzdotai/otari:0.36.0 otari serve`, set `cors_allow_origins`, add pricing entries (402 without), Ollama `gemma4:e4b` as `google/gemma4-e4b`.

Other providers: OpenAI; OpenRouter (button "Connect with OpenRouter", default `google/gemma-4-31b-it:free`, free tier 20 req/min and 50/day until 10 credits bought, keys `sk-or-`); Anthropic (runtime adds `anthropic-dangerous-direct-browser-access: true`; org may still refuse: `LLM HTTP 401 ... CORS requests are not allowed for this Organization`); LiteLLM; Ollama.
Model check: `GET <router>/models`, error `Model "X" is not published by this upstream`.

`llm.js` facts:
- Always `stream: true`, `tool_choice: auto`, SSE. No `max_tokens`. Keeps Gemini `extra_content` thought signatures. Header `X-Nsdeploy-LLM-Route` marks route.
- Mock: `base_url` = `browser://mock` gives deterministic `browserMockCompletion`. `llm_router.mock:true` + mock `base_url` = no-key quick start. `isPublishedMockRouter` / `router_correction` fix a stale saved mock router. `mock` is ignored when `publisher_funded` is set.

BYOK (`byok.js`, `index.js:boot`):
- localStorage `nsweb-byok-profiles-v1`, max 12 profiles. Tab choice in sessionStorage (`nsweb-byok-tab-key`).
- Loopback only: also mirrored to cookie `nsweb_byok_profiles_v1` (180 days, SameSite=Lax, 3800 chars).
- Key never read from URL: `?key=` is stripped, `router`/`model` params ignored. Trace shows `keySource: "local BYOK (not shown)"`.
- `boot` opts: `originUrl`, `sandboxWorkerUrl`, `byokKey`, `router`, `model`, `runner`. Sets `window.__nsweb = {engine, trace}`. Returns `{engine, trace, actions:{register, refreshHostForms}}`.

Publisher-paid (`llm_router.publisher_funded: true`; `bundle_and_hosting.md` "Paying for visitors' model calls", `runtime/README.md`):
- Calls `base_url` with no key, no `Authorization`. If visitor adds key, switches to `byok_router`; visitor key never goes to `base_url`.
- Partner networks also run on `base_url`, so publisher pays for them.
- Needs a proxy (e.g. Cloudflare Worker): accept `POST /chat/completions` without auth, add site key, answer CORS preflight (also on errors), set `max_tokens`, hard spend cap, per-visitor limit, model allow-list, request size limit. On limit: 429, `Content-Type: text/plain`, short message (chat shows it as written). `GET /models` optional.
- Repo ships NO proxy code. A reusable proxy template would be new.

Cost limits in runtime:
- `max_steps` in network (default 12).
- Hard-coded in `engine.js:runTurn`: `maxRemoteCalls` 4, `maxCallsPerPeer` 1, `maxAgentCalls` 24, deadline 90 s. `RemoteRegistry` `maxDepth` 5. History cut to last 24 messages.
- Partner networks use caller's model and caller's `max_steps`.
- `runner.js:estimateRemoteCost` rough price table for consent card. Token estimate in consent: `Math.round((requestText.length + 300) / 4) * 2`.

## 4. MCP (`mcp.js`, `runner.js`, `engine.js:resolveMcp`)

- Transport: JSON-RPC over HTTP POST only (Streamable-HTTP style). Version `2025-06-18`. Flow: `initialize`, `notifications/initialized`, `tools/list`, `tools/call`.
- Headers sent: `Content-Type: application/json`, `Accept: application/json, text/event-stream`, `MCP-Protocol-Version`, `Mcp-Session-Id`.
- Response may be JSON or SSE; notifications become progress; reply picked by id.
- NOT supported: stdio, GET SSE stream, OAuth, session DELETE.
- Server must allow browser origin via CORS (allow the 4 headers above, expose `Mcp-Session-Id`).
- Auth: only `sly_data.http_headers[serverUrl]` (`engine.js:resolveMcp`). Host passes `slyData` to `runTurn`. Spec says interactive auth is future work.
- Detection (`generated/graph.gen.mjs:is_mcp_ref`): string URL containing `/mcp/`, ending `/mcp`, containing `//mcp.` or `.mcp.` is MCP. Object `{url, tools}` is always MCP. Any other https string = remote agent network. MCP at an odd URL: use the object form.
- Tools exposed as `mcp_<name>` (safeName, 60 chars). Errors: `MCP tool error: ...`.
- BUG: `runner.js:buildToolTable` lists all tools from `tools/list`; the `{url, tools:[...]}` allow-list is not applied, though spec says descriptor MAY restrict names.
- Consent: third-party MCP asks at discovery (`phase:"discover"`, "(discover available tools)") and at each call (`phase:"call"`). Same-origin MCP gets none (except `/ext-mcp` proxy routes). `allowed_peers` also applies to MCP origins.
- Static sites cannot expose MCP: `agent_mcp.available:false`, `deployment.direct_mcp_requires_cors:true`, `public_mcp_facade` field exists.

## 5. WebMCP

- NOT implemented. `grep modelContext` over whole repo: zero hits. `README.md` FAQ (line ~548-550): "WebMCP integration is listed as future work"; sites built with the skill do not support it. `docs/worldwide_agentic_web_mvp_spec.md:497` lists it under additional work.
- README principles line 48 still says networks "can call MCP and WebMCP tools" (marketing, not code).
- `docs/agentic_websites.md` ScopeGate Studio row claims a "WebMCP / action-bridge capability broker" (community, unverified).

## 6. CRUSE rich UI (`cruse.js`, `cruse-render.js`, `runner.js`)

Needs `cruse: {version: 1}` in the network. Adds `render_cruse` tool + prompt context. Without the block, build warns.
Kinds: `form, choice, confirm, info, report, table, chart, html, action`.
- `form`: max 40 fields; types string/number/integer/boolean/array; `enum`; `format` date/time; `x-ui` (`widget:"radio"`, `enumLabels`); `required`; `submitLabel`; `submit.actions` bindings (max 12) with `inputs` mapping to site actions.
- `choice`: options with title/value/subtitle/meta.
- `table`: columns + rows (scalars or null).
- `chart`: `bar` or `line`; labels max 120; series max 8, numeric; `summary` required; optional `unit`; SVG plus "View chart data" table. Palette hard-coded.
- `report`: markdown subset (headings, lists, tables, code, inline code/bold/italic/links).
- `html`: sanitized allow-list; drops script/style/iframe/svg/img/form.
- `info`: label to value fields. `confirm`: yes/no card.
- `action`: `{kind:"action", action:<exact ref>, arguments}`.
- Component ids match `^[\w.-]{1,100}$`; dupes removed; wrapped in `cruse-ui` fences or the tool; parent consolidates children's presentations.
- Hook for console checks: `renderPresentation` (see `bundle_and_hosting.md`).

## 7. `sly_data` privacy (`generated/sly_data.gen.mjs`, `kernel.js`, `runner.js`)

- Redaction in traces: `redactSlyData` shows `<redacted>`.
- Deny by default downstream: peers get only keys in the calling front agent's `allow.to_downstream.sly_data` (`allowedDownstreamSly`, `filterSlyData`). Upstream via `allowedUpstreamSly`.
- Peer result path is text + presentation only; sly_data does not come back upstream.
- Coded tools get no sly_data unless their `allow` grants keys (`runner.js:dispatchToolCall`). `mergeToolSlyData` does not overwrite existing keys unless `sly_data_output_schema` declares them.
- Parallel tool calls use private sly snapshots (`executeToolCalls`, concurrency 4). `website_*` tools are not parallel-safe.
- REST toolbox (`dispatchRest`) adds `sly_data.backend_token` as Bearer and ignores model URLs; but toolbox is blocked in static builds.
- Partner request = request text + filtered sly_data only.
- GAP: `filterSlyData` accepts `"*"`, spec says name fields explicitly.
- Coded-tool sandbox (`sandbox.js`, `sandbox-worker.js`): module worker, `fetch/XHR/WebSocket/EventSource/importScripts/sendBeacon` replaced with throwers, eval/Function blocked, CSP probe is the hard gate, bundle fetched host-side and loaded via blob, static/dynamic `import` rejected by regex (not the boundary), SRI `sha256/384/512` checked and fails closed, default timeout 15000 ms. Tool classes need `invoke` or `asyncInvoke(args, sly)`; `progress_reporter` injected in args.

## 8. Site actions and bridge (`actions.js`, `action-transport.js`, `discovered-actions.js`, `form-actions.js`)

Definition: `name` (`^[A-Za-z][\w-]{0,79}$`), `description`, `inputSchema` (small JSON Schema subset, no `pattern`, depth max 8, `additionalProperties:false` only), `outputSchema?`, `effect` read|write|irreversible, `availability` local-only|bridge|top-level, `callerOrigins` (exact or `"*"`), `timeoutMs` 100-300000 (default 180000), `confirmsInWindow`, `execute(args,{requestId,signal})`. Module exports `registerActions(actions)`.
- Data cap 64 KB (`cloneData`). Throw/timeout gives receipt `status:"unknown"` ("do not retry"). Receipt statuses: `succeeded`, `cancelled`, `unknown`, `not_started`.
- Only `irreversible` shows a confirmation dialog. `read` and `write` run at once (known gap vs spec 3.1; SKILL.md says report it).
- `actions.agentTools` becomes `website_<name>` tools. Partners get only bridge-shared actions listed in their own `agentTools`.
- Bridge: hidden sandboxed iframe (`allow-scripts allow-same-origin`) for reads, 10 s handshake, then popup fallback (120 s). Writes and `top-level` run in a popup opened from a user click (bridge checks `window.top === window && window.opener`). MessageChannel handshake, catalog max 100, one request at a time per connection, unique `requestId`, `execute` timeout 180 s, others 15 s. Dialog "Request from <origin>". `setActionWindowPrompt` hook for chat.
- Auto-discovery: `actions.catalog` (static JSON; kinds `form`/`http`; response max 48 KB; `credentials:"omit"`; redirects error; fingerprint check) and `actions.pages`/`hostPage` (`form-actions.js`: parses page HTML without running scripts; own origin only; 1 MB cap; refuses password/file/image controls, `onsubmit`, field names matching `password|secret|token|csrf|authorization|cookie|credit card|cvv|otp`). Discovered actions are NOT `website_*` tools; agent can only offer buttons/forms the visitor submits.
- Trace bus (`trace.js`): spans for compile/model/tool/remote/error; `export()` = "HAR for agents" JSON. Good demo material.

## 9. Extension points (what you can change)

- Runtime copy is the site owner's to change (`runtime/README.md`). Bug fixes go to skill copy; PRs welcome for features. nsdeploy plans a move to a runtime on the neuro-san TS package (nsdeploy PR #10), which has no `website_*` tools yet.
- `index.js` exports `Engine`, `TraceBus`, `mountApp`, `AgentNetwork`, `validateNetwork`, `parseHocon`, `ActionRegistry`.
- Engine hooks: `onConsent`, `onLinkRequired`, `onActionConfirm`, `onAnswerDelta`. UI slots `data-ns-slot` = header/chat/agents/settings. `--ns-*` CSS vars. `engine.streamTurn()` with `steer()`. `Engine.runTurn(userText, {slyData, interaction})`.
- `?runner=langchain` loads `generated/agent-runner.bundle.js` (about 1.5 MB) only if `deployment.mode !== "static"`.
- `link_slots` / `links.json`; `_persistLink` posts to `/_nsdeploy/links` only when non-static.
- Live URL mode (`references/live_url_mode.md`): companion assistant over snapshot `site-content.json` with `templates/content-actions.js` (`search_site_content`, `get_site_records`). Cannot see visitor session. Weaker than bundle mode.
- Templates (`templates/`): `network.hocon` (commondefs `grounding_rules`, `partner_rules`, `cruse_rules`; model `alibaba/qwen3.8-flash`; `max_steps:12`; `cruse:{version:1}`; `link_labels`), `site.js` (GREETING, DIALOGS, `AssistantMount`), `assistant-section.html`, `assistant.css`, `site-actions.js`, `standalone-index.html`, `bridge/*`, `tests/{agentified.test.mjs, scripted_model.mjs, stub_*.mjs}` (scripted-model test scaffold: copy for own tests). Many `TODO:` markers in templates must be removed or build errors.
- Examples (`examples/`): 3 plain sites (`guesthouse`, `harbor_tours`, `marrow_point_pizza`) + `_agentified` copies. Networks `tidewhistle_guesthouse`, `marrow_point_harbor_tours`, `little_oven_pizza`. Link by listing each other in `allowed_peers` + HOCON partner URLs + `link_labels`. Guesthouse/harbor are multi-file JS; pizza is single `script.js`. Each agentified folder has `tests/`.

## 10. Known bugs, limits, quirks

Open GitHub bugs (from `hackathon_details.md`, Nov 28): `build_network.mjs` and runtime disagree on `requests_get` tools; cycle check misses networks on a subpath; Agents panel merges partner networks on same host.
Documented limits (`SKILL.md`): `write` actions skip dialog; every agent sees every `website_*` tool; a partner that never answers leaves chat waiting (no stop button, reload only); consent card shows 140 chars; "Always allow" lasts until reload; under a subpath or different host name a partner naming this site may show a card for this site; LLM provider must allow CORS; the network file is public; tab-scoped (no background tasks).
Found in code: MCP `tools` allow-list ignored; `filterSlyData` `"*"`; no `max_tokens`; engine limits hard-coded; MCP client POST-only; only `networks[0]` is top.
Console noise: "[DOM] Password field is not contained in a form"; harmless CORS error on `<router origin>/agent-manifest.json`.
Wrong-origin trap: LLM router CORS errors look like network errors (404 on `/v1`).

## 11. Judging, validation, submission in repo

- No judging criteria, no rubric, no submission steps in repo.
- Validator promised, not shipped. Community validators exist per `docs/agentic_websites.md` (BacaJelas, RungLab Trust Peer, AegisWeave, Agent Crash Test, Agent Customs, Agent Atlas). Run any of them against our site as a free pre-check.
- Site must stay up and free until Jan 18, 2027. Stage 1 is pass/fail on conformance (from `hackathon_details.md`).

## 12. What community sites already do (`docs/agentic_websites.md`)

Trust and audit tools (Agent Customs, Agent Atlas, ScopeGate Studio, NandaSeal Trust Studio, FactGate, RungLab Trust Peer, Agent Crash Test, AegisWeave); local no-key inference (Plainly on Gemini Nano, Shutdown Clerk small in-browser model); procurement and sealed bids (OpenRFQ, AegisWeave); a real shop (Kasirku, 2,000+ products); cross-origin demos (Trip Relay, Overlap, Recalled?, Holovessel, Deadline Desk + Spare Hours); BacaJelas (named agents, `sly_data` policy, validator). Crowded: trust/audit. Open: real services with real data, richer CRUSE, MCP-backed partners.

## Gaps and opportunities

1. WebMCP: zero code. A site that registers actions on `navigator.modelContext` (when present) AND consumes them would be first. Cheap form: a small shim in `site.js` that mirrors `ActionRegistry` actions into `navigator.modelContext.registerTool`. Spec and README both name it.
2. MCP allow-list bug: fix `runner.js:buildToolTable` to honor `{url, tools}`. Easy PR, shows engineering.
3. MCP auth: only via `sly_data.http_headers`. No OAuth, no GET/SSE stream. A working authed third-party MCP demo (token held in visitor tab, kept out of the LLM) is a strong `sly_data` story.
4. Publisher-funded proxy: repo gives rules but no code. Ship a ~50 line Cloudflare Worker with `max_tokens`, per-IP limit, model allow-list, daily cap, plain-text 429. Lets judges try with zero key and zero friction; also protects the $2 Otari balance. Must keep site free until Jan 18.
5. `max_tokens`: runtime never sends it. Add a manifest or panel field. Also lets the broken `qwen3-14b/30b-a3b` models work.
6. Confirm dialogs for `write` effects (spec 3.1 gap). Doing it right is a visible conformance win.
7. Tighten `sly_data`: reject `"*"`, demo a trace showing a private field never reaching a partner.
8. Engine limits (4 remote calls/turn, 1 per peer) are hard-coded. A fan-out design needs an MCP aggregator or a deliberate 4-partner chain.
9. Multi-network manifests: only `networks[0]` is top. Nobody uses others as peers within one origin.
10. CRUSE is under-used: `chart`, `form` with `submit.actions`, `choice` and `confirm` give polished UI for little work. Examples barely use them.
11. Local/no-key inference (WebLLM, Gemini Nano) is allowed by spec section 7 and already tried by two community sites; a fallback for judges with no key is still a plus.
12. Trust: sign or hash the network file (SRI-style `integrity` exists only for coded tools). NandaSeal exists; still room.
13. Discovery: runtime does not read A2A `/.well-known/agent-card.json`. Cheap to also publish one.
14. Validator not shipped: self-run `build_network.mjs --check`, `check_partner.mjs`, and 1-2 community validators; keep the outputs as evidence in the submission.
15. Demo: three-site chain with consent cards, bridge popup, and trace export makes a clear 2-minute video. Pick real data, not toy.
