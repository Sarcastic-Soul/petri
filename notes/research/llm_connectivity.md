# LLM connectivity: let any visitor use any model

Researched 2026-11-29. Live checks done the same day: CORS preflights with `curl`,
OpenRouter `/api/v1/models`, Vercel AI Gateway `/v1/models`, npm and PyPI registries.
Items marked (unverified) came from one weak source or none.

## 1. Recommended design: a "model connector" layer

Keep the reference runtime. Do not rewrite it around the Vercel AI SDK (see 2.1).
`runtime/llm.js` already speaks OpenAI chat completions to any `base_url`, and
already special-cases `browser://mock`. Add one small file, `runtime/connectors.js`,
that is a table of presets. Each preset says: base URL, default model, header quirks,
tool-calling level (`native`, `emulated`, `none`), and a help text for failures.
Everything stays one code path (`LlmClient.chat`), so trace, consent cards and the
engine loop do not change.

### Settings panel, in this order

1. **Try it now** (publisher-paid default). No key. Our proxy, section 1.3.
2. **Connect with OpenRouter** (OAuth PKCE, one click, free models available).
3. **Connect with Otari** (OAuth PKCE; reference code exists already).
4. **Use my own key.** One dropdown, presets with the right base URL:
   OpenAI, Anthropic, Google Gemini, Groq, Mistral, Together, Fireworks, DeepSeek,
   xAI, Cerebras, Vercel AI Gateway, OpenRouter, Otari, Custom URL.
   All of these passed our CORS check (section 3).
5. **Run on my computer.** Ollama, LM Studio, llama.cpp server, vLLM, Custom
   localhost. A "Test connection" button that shows the exact fix command when the
   browser blocks the call (section 5).
6. **Run in this browser.** Chrome built-in AI (Gemini Nano), WebLLM (WebGPU),
   optional Transformers.js. Shown only when the feature check passes.

### Wiring

| Connector | How it is wired | Tool calls |
|---|---|---|
| Publisher default | `llm_router.publisher_funded:true`, `base_url` = our `/api/llm` (same origin) | native |
| BYOK presets | `byok_router` = preset base URL, key as `Authorization: Bearer` | native (model dependent) |
| OpenRouter / Otari OAuth | existing `openrouter-connect.js`, `otari-connect.js` | native |
| Localhost | base URL `http://localhost:<port>/v1`, key optional, `fetch(..., {targetAddressSpace:"loopback"})` | native if model supports it |
| WebLLM | new `browser://webllm`, handled in `llm.js` like `browser://mock`; calls `engine.chat.completions.create` | native only for Hermes 7-8B; else emulated |
| Chrome built-in AI | new `browser://chrome-ai`; adapter around `LanguageModel` | emulated (web API has no shipped tool use) |
| Mock | existing `browser://mock` | scripted |

"Emulated" means: put tool schemas in the prompt, force JSON output
(Chrome: `responseConstraint`; WebLLM: `response_format` JSON schema), parse it, and
return the same `{content, toolCalls, finishReason}` object the runtime expects.
One shared emulation helper serves both in-browser connectors.

### Fallback order (auto, with a visible banner, never silent)

1. Visitor's saved connector (their key or local model) wins always.
2. Else the publisher default.
3. If the default answers 429 (limit) or 402/5xx (budget gone), show its plain-text
   message and the buttons: OpenRouter free models, Otari, paste a key, Chrome AI,
   in-browser model.
4. If nothing works and the site is a demo: offer `browser://mock`, labelled as mock.

### Small changes needed in `llm.js` (found in the repo)

- Send `max_tokens` (default 2048, panel field). The runtime never sends it today,
  which breaks `qwen3-14b/30b-a3b` on Otari (40960 output tokens requested).
- Pass `targetAddressSpace` for localhost URLs.
- Keep the Anthropic header (already there).
- OpenRouter connect: add `limit` and `expiration` params to the auth URL (documented,
  optional). Today the code sets only `callback_url`, challenge, `state`, `key_label`.

### 1.3 Publisher default, simplest for Next.js on Vercel

Route handler `app/api/llm/chat/completions/route.ts` that forwards to
`https://ai-gateway.vercel.sh/v1/chat/completions`. Plain `fetch`, no AI SDK needed.

- Dedicated AI Gateway API key with a **daily budget** (key budget, refresh `daily`).
  This is the hard backstop. It is a soft cap (can overshoot a little; takes up to
  about 5 minutes to apply).
- Our own counters in Upstash Redis (`@upstash/ratelimit` 2.2.3): per IP and global
  per day, counted in **model calls**, not chat messages (one message can trigger up
  to 24 model calls in this engine).
- Allow-list one or two models. Clamp `max_tokens` (1024). Cap body size (64 KB).
  Drop unknown fields. Keep `tools`, `tool_choice`, `stream`.
- Return 429 with `Content-Type: text/plain` and a short human sentence. Answer
  OPTIONS with CORS headers, also on errors (partner sites may call our base URL).
- Kill switch env var. Log token usage only, never message text.
- Default model suggestion (AI Gateway prices, per million tokens in/out):
  `anthropic/claude-haiku-5.5` $0.10/$0.50, `openai/gpt-6-luna` $0.10/$0.50,
  `alibaba/qwen3.8-flash` $0.15/$0.47 (the Otari default too).
  One turn of ~8k in + 1k out on Haiku 5.5 is about $0.0013, so a $5 daily budget is
  roughly 3,800 turns. Pick the model after testing tool calls on our network.

## 2. Findings

### 2.1 Vercel AI SDK

- Latest: `ai` **7.0.184** (npm `latest`, checked 2026-11-29). ESM only, Node >= 22.
  AI SDK 7 announced 2026-06-25. v6 line: 6.0.339. v5 line: 5.0.294.
  Source: https://vercel.com/blog/ai-sdk-7 , https://registry.npmjs.org/-/package/ai/dist-tags
- Runs in the browser: yes in practice. Chrome's own guide (2026-07-16) uses
  `streamText` client-side with the Prompt API provider:
  https://developer.chrome.com/blog/prompt-api-with-vercel-ai . The docs do not state
  browser support for the registry or providers (unverified). Bundle size not measured.
- BYOK in browser: build a provider with the user key, e.g. `createAnthropic({apiKey,
  headers:{"anthropic-dangerous-direct-browser-access":"true"}})`. `headers` is a
  documented option. https://ai-sdk.dev/providers/ai-sdk-providers/anthropic
- First-party providers listed: xAI, OpenAI, Anthropic, Google, Vertex, Mistral, Cohere,
  DeepSeek, Moonshot, Groq, Together, Fireworks, Alibaba, DeepInfra, Cerebras,
  Hugging Face, Baseten. https://ai-sdk.dev/providers/ai-sdk-providers
- OpenAI-compatible: `@ai-sdk/openai-compatible` 3.0.96 (`createOpenAICompatible`).
- Registry: `createProviderRegistry({openai, anthropic})` then
  `registry.languageModel("anthropic:claude-haiku-5.5")`. `customProvider` for aliases
  and allow-lists. A bare string model id uses the global provider, default = Vercel AI
  Gateway. https://ai-sdk.dev/docs/ai-sdk-core/provider-management
- Community providers: `ai-sdk-ollama` 4.6.4 (peer `ai ^7.0.137`; recommended for tool
  calls; works in Node and browsers per its docs), `ollama-ai-provider-v2`;
  `@browser-ai/core` (Chrome/Edge built-in), `@browser-ai/web-llm`,
  `@browser-ai/transformers-js` all 3.0.4 (2026-10-01, peer `ai ^7`).
  https://ai-sdk.dev/providers/community-providers/browser-ai
- Agents: `ToolLoopAgent` (loop, history, `stopWhen`, `prepareStep`);
  `WorkflowAgent` (`@ai-sdk/workflow`, durable); `HarnessAgent` (experimental, Claude
  Code/Codex style). Tool approvals built in.
- Verdict: **alongside, not inside.** The reference engine has its own agent loop,
  consent cards, `sly_data` rules, trace spans and call limits. `ToolLoopAgent` would
  duplicate and bypass them. A second abstraction, ESM-only, with its own message
  format, adds bundle weight and debug surface. `fetch` to OpenAI-compatible endpoints
  already covers every cloud provider we tested. For in-browser models use
  `@mlc-ai/web-llm` and Chrome's `LanguageModel` directly. Use the AI SDK only if we
  want a separate server-side feature (for example a Next.js `/api` helper), and even
  then the proxy needs none.

### 2.2 Direct browser calls (CORS), tested 2026-11-29

Test: `OPTIONS` preflight with `Origin: https://example.com`, headers
`authorization,content-type`, then a real `POST` with a fake key to see if error
bodies are readable.

| Provider | Base URL used | Preflight | Error body readable | Notes |
|---|---|---|---|---|
| OpenAI | `api.openai.com/v1` | ok | yes | |
| Anthropic | `api.anthropic.com/v1` (OpenAI-compat `/chat/completions`) | ok, `*` | yes | needs header `anthropic-dangerous-direct-browser-access: true`; org setting can still refuse; compat layer "not for production", no prompt caching, `strict` ignored; Claude 5.5 models reject forced `tool_choice`, `auto` is fine |
| Google Gemini | `generativelanguage.googleapis.com/v1beta/openai` | ok (reflects origin) | yes | thought signatures in `extra_content` (runtime keeps them) |
| Groq | `api.groq.com/openai/v1` | ok | yes | |
| Mistral | `api.mistral.ai/v1` | ok | yes | |
| Together | `api.together.xyz/v1` | ok | yes | |
| Fireworks | `api.fireworks.ai/inference/v1` | ok | yes | |
| DeepSeek | `api.deepseek.com` | ok (reflects origin) | yes | |
| OpenRouter | `openrouter.ai/api/v1` | ok | yes | also `/auth/keys` ok |
| Otari | `api.otari.ai/api/v1` | ok | yes | needs `/api/v1`; EU key uses `eu.` host; `/models` needs a key |
| xAI | `api.x.ai/v1` | ok | yes | extra |
| Vercel AI Gateway | `ai-gateway.vercel.sh/v1` | ok (reflects origin) | yes | extra; visitors with a gateway key can use it |
| Cerebras | `api.cerebras.ai/v1` | ok | **no** (error replies lack CORS header) | failures look like network errors |
| Perplexity, Cohere | | ok | not checked | |

Result: none of the ten requested needs a proxy for a plain user key. A proxy is only
needed for providers that block CORS (not found among the above) or for our own paid
default. Preflight success does not prove a key works; Anthropic org policy is the
known exception. Re-run this probe before submission (providers change).

### 2.3 OpenRouter

- OAuth PKCE: send visitor to
  `https://openrouter.ai/auth?callback_url=<https page>&code_challenge=<S256>&code_challenge_method=S256`
  (+ optional `state`, `key_label`, `limit` in USD, `expiration`: 1-hour ... 1-year).
  Callback returns `code` (single use, 10 min). Exchange from the browser:
  `POST https://openrouter.ai/api/v1/auth/keys` with `{code, code_verifier,
  code_challenge_method:"S256"}` -> `{key}`. Preflight allows the browser call.
  Localhost callbacks work on any port. S256 required.
  https://openrouter.ai/docs/guides/overview/auth/oauth.md
  Their docs advise not to store the key in browser storage; the reference runtime does
  (section 2.7). Use `limit` + `expiration` to bound damage.
- Free model limits: 20 req/min; 50/day under 10 credits bought, 1000/day after.
  https://openrouter.ai/docs/api-reference/limits
- Prices below are from `GET /api/v1/models?supported_parameters=tools`, 2026-11-29,
  USD per million tokens (input/output). 387 tool-capable models listed.
  Popularity (7-day tokens) leaders in the tool-calling collection: DeepSeek V4.1
  Flash 1017, Tencent Hy4 flash, DeepSeek V4.1 Flash, GLM 5.3 Flash. That is usage,
  not quality. Test tool calls on our network before choosing.
  https://openrouter.ai/collections/tool-calling-models

| Model id | In / Out | Ctx |
|---|---|---|
| `google/gemma-4-31b-it:free` (current repo default) | free | 262k |
| `google/gemma-4-26b-a4b-it:free` | free | 262k |
| `nvidia/nemotron-3-ultra-550b-a55b:free` | free | 1M |
| `nvidia/nemotron-3.5-lightning:free` | free | 1M |
| `openai/gpt-6-luna` | 0.05 / 0.25 | 1.05M |
| `openai/gpt-oss-120b` | 0.05 / 0.25 | 131k |
| `openai/gpt-5-nano` | 0.025 / 0.20 | 400k |
| `deepseek/deepseek-v4-flash` | 0.072 / 0.144 | 1M |
| `deepseek/deepseek-v4.1-flash` | 0.051 / 0.567 | 1M |
| `tencent/hy4-flash` | 0.035 / 0.14 | 1M |
| `minimax/minimax-m3.1-flash` | 0.075 / 0.30 | 1M |
| `qwen/qwen3.8-flash` | 0.15 / 0.47 | 1M |
| `z-ai/glm-5.3-flash` | 0.15 / 0.50 | 1M |
| `anthropic/claude-haiku-5.5` | 0.10 / 0.50 | 1M |
| `anthropic/claude-sonnet-5.5` (for a "best quality" pick) | 2.00 / 10.00 | 1M |

### 2.4 Otari and gateways

- Otari = Mozilla's open-source gateway (Apache 2.0); the repo `mozilla-ai/otari`
  replaces what was called any-llm-gateway (rename inferred, unverified). Features:
  virtual keys scoped to user/workspace/model, budgets checked before each call, usage
  tracking, 40+ providers. Docker: `docker run -v otari:/data -p 127.0.0.1:8000:8000
  mzdotai/otari:latest` (SQLite; Compose uses Postgres). PyPI client `otari` 0.4.1
  (2026-09-25). `any-llm-sdk` 1.55.0 (2026-11-25). https://github.com/mozilla-ai/otari
- LiteLLM proxy: PyPI `litellm` 1.111.1 (2026-11-29). Works, but needs a Python
  server and a database for budgets. More moving parts than a Next.js route.

### 2.5 Local models

- Ollama: default allowed origins are only `127.0.0.1` and `0.0.0.0` style hosts, so
  an https site is **blocked until** `OLLAMA_ORIGINS=https://our-site.vercel.app` (or
  `*`) is set. Linux: `systemctl edit ollama.service`, add
  `Environment="OLLAMA_ORIGINS=..."`, then `daemon-reload` and restart. macOS:
  `launchctl setenv OLLAMA_ORIGINS "..."`, restart app. Windows: user env var, restart.
  OpenAI endpoint `http://localhost:11434/v1`. https://docs.ollama.com/faq
  Tool calls: supported, with streaming; model must support tools (docs example uses
  `qwen3`). https://docs.ollama.com/capabilities/tool-calling
- LM Studio: port 1234, "Enable CORS" switch in server settings. Tool use works on
  `/v1/chat/completions`; hammer-badge models have native templates, others use a
  generic prompt. https://lmstudio.ai/docs/developer/openai-compat/tools
- llama.cpp `llama-server`: README says it reflects the request Origin by default;
  flags `--cors-origins`, `--api-key`; tool calls need the Jinja chat template
  (`--jinja`, on by default). Default port: check your build (README text said 9931;
  commonly 8080) (unverified).
- vLLM: CORS **off by default**; start with `--allowed-origins '["https://our-site"]'`;
  tools need `--enable-auto-tool-choice --tool-call-parser <name>`.
  https://docs.vllm.ai/en/latest/cli/serve/
- Browser rules for https page -> localhost (Chrome):
  - Local Network Access prompt shipped in **Chrome 142**. Since then two permissions:
    `local-network` and `loopback-network`. An https page calling
    `http://localhost` needs `loopback-network` (user prompt, best from a click).
  - `fetch(url, {targetAddressSpace:"loopback"})` exempts the call from mixed-content
    blocking and checks the resolved address matches.
  - Do not add Private Network Access headers to new code; plain CORS is enough.
  - In iframes both need `allow="local-network; loopback-network"` plus a
    `Permissions-Policy` header on the top page.
  - Firefox: same kind of prompt rolling out from **Firefox 151** (prefs
    `network.lna.enabled/blocking`). Safari: not checked.
  Sources: https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access ,
  https://developer.chrome.com/blog/local-network-access ,
  https://support.mozilla.org/en-US/kb/control-personal-device-local-network-permissions-firefox
- Fallback for locked-down laptops: a tunnel (cloudflared/ngrok) gives an https URL
  with no LNA prompt, at the cost of exposing the model; show it as an advanced tip.

### 2.6 In-browser models

- **WebGPU** (web-features explorer): Chrome and Edge desktop 144 (2026-01), Chrome
  Android 121, Safari 26 on macOS and iOS (2025-09), Firefox not shipped. Chrome on
  Linux may still lag (unverified). https://web-platform-dx.github.io/web-features-explorer/features/webgpu/
- **WebLLM** `@mlc-ai/web-llm` **0.2.89** (repo main). Function calling still "WIP".
  `functionCallingModelIds` in `src/config.ts` lists only Hermes-2-Pro-Llama-3-8B,
  Hermes-2-Pro-Mistral-7B, Hermes-3-Llama-3.1-8B. Those need roughly 5+ GB VRAM
  (unverified figure). Prebuilt catalog also has Qwen3 0.6B/1.7B/4B/8B,
  Llama-3.2 1B/3B, Llama-3.1-8B, Phi-4-mini, SmolLM3-3B, Gemma-4-E2B, gemma-3-1b.
  Rule: use Hermes-3-8B for native tools; use Qwen3-4B or Qwen3-1.7B with the
  emulation helper; offer Qwen3-0.6B only as a "tiny demo". Weights cache in
  IndexedDB (first load is hundreds of MB to several GB).
  https://github.com/mlc-ai/web-llm , https://raw.githubusercontent.com/mlc-ai/web-llm/main/src/config.ts
- **Transformers.js** `@huggingface/transformers` **4.3.2** (v4 released 2026-02-09;
  next: 4.4.0-next.1). New C++ WebGPU runtime, models above 8B supported, GPT-OSS 20B
  reported ~60 tok/s on an M4 Pro Max. Blog does not mention tool calling.
  https://huggingface.co/blog/transformersjs-v4 . Treat as stretch goal (emulated tools).
- **Chrome Prompt API** (`LanguageModel`, Gemini Nano): stable for web pages in
  **Chrome 148**, extensions since 138. Needs 22 GB free disk, GPU > 4 GB VRAM or CPU
  with 16 GB RAM and 4+ cores; desktop only (no Android/iOS). First use downloads the
  model and needs a user click. Not in Web Workers. Cross-origin iframes need
  `allow="language-model"`. Structured output via `responseConstraint` (JSON Schema).
  **Tool use is not shipped**: it is listed as a planned post-launch addition in the
  Intent to Ship, and the explainer shows a `tools` option for `create()`. Plan for
  emulation and feature-detect `tools` later.
  https://developer.chrome.com/docs/ai/prompt-api ,
  https://github.com/webmachinelearning/prompt-api ,
  https://groups.google.com/a/chromium.org/g/blink-dev/c/iR6R7-nQeHI
  Edge has its own Phi-4-mini built-in model (via `@browser-ai/core` docs).

### 2.7 Publisher-paid default: protection options

| Option | Fits | Notes |
|---|---|---|
| Next.js route + AI Gateway key budget + Upstash counters | **Best, simplest** | No extra server. Budget is soft; add own counter. |
| AI Gateway budgets | scope: team, project, key, user; refresh daily/weekly/monthly | Rejects with HTTP 402 `quota_for_entity_exceeded`. BYOK spend is not counted. Zero token markup, also with BYOK. Free tier = subset of models and lower rate limits. https://vercel.com/docs/ai-gateway/observability-and-spend/budgets , https://vercel.com/docs/ai-gateway/pricing |
| Vercel WAF rate limiting | first layer | All plans. Hobby: 1 rate-limit rule per project, keys IP or JA4, fixed window, 10s to 10min. Counters are per region. `@vercel/firewall` 1.2.6 for in-code checks. https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting |
| BotID (`botid` 1.5.13) | optional | Basic free on all plans; Deep Analysis $1 per 1,000 checks. Needs client-side setup and may block automated judge browsers (risk 3). https://vercel.com/docs/botid |
| Upstash `@upstash/ratelimit` 2.2.3 + `@upstash/redis` 1.41.1 | per-IP and global daily | Sliding window plus a daily counter key. |
| Otari self-host (Docker) | if we want a ready key/budget UI | One more service to keep alive until Jan 18. |
| LiteLLM proxy 1.111.1 | no | Python server plus DB. |
| Cloudflare Worker (repo suggestion) | works | Needs a second platform; Next route is simpler if already on Vercel. |

Next.js current: 16.4.6.

### 2.8 Key storage

Rules for the connector layer:
1. Default: keep the key in memory only for the tab session.
2. Checkbox "Remember on this device" writes to `localStorage`; otherwise
   `sessionStorage` at most. Never cookies for non-loopback hosts.
3. The key goes only to the router the visitor chose. Never to our server, never in a
   URL, never in logs or the trace. Our proxy never receives a visitor key (the
   runtime already switches to `byok_router` when a key exists).
4. Strict CSP and Trusted Types on our pages; any script on the origin can read
   `localStorage`. Do not load third-party scripts on the same origin as the settings
   panel. Advise limited, expiring keys (OAuth flows set `limit`/`expiration`).
5. A "Forget key" button wipes both stores.

Reference runtime today (`byok.js`): profiles in `localStorage` key
`nsweb-byok-profiles-v1` (max 12), per-tab copy in `sessionStorage`
(`nsweb-byok-tab-key` and related), cookie mirror `nsweb_byok_profiles_v1` only on
loopback hosts. `?key=` is stripped from URLs. Trace shows `local BYOK (not shown)`.
OpenRouter PKCE verifier and state live in `sessionStorage` and are removed after use.

## 3. Risks

1. **Cost fan-out.** One visitor message can cause up to 24 model calls, and partner
   networks run on our `base_url` too. Count model calls; cap `max_tokens`; keep a
   tiny allow-list; watch the daily budget during judging (Jan 11 to Jan 18).
2. **Soft caps.** AI Gateway budgets overshoot a bit and lag up to ~5 minutes. Keep
   our own Redis counter and a low key budget. Set provider-side alerts.
3. **Judges behind shared IPs or using automation.** A tight per-IP limit or BotID can
   lock out a judge office or an agent-driven browser. Use generous per-IP limits
   (for example 60 calls per 10 min, 300 per day), skip Deep Analysis, and always show
   the fallback buttons on 429.
4. **Anthropic org CORS refusal** (`CORS requests are not allowed for this
   Organization`) and Anthropic compat layer limits. Tell users to use OpenRouter for
   Claude if blocked.
5. **CSP versus "any URL".** A strict `connect-src` list blocks custom and localhost
   providers. Choose: allow `https:` plus `http://localhost:*` `http://127.0.0.1:*`
   in `connect-src`, and keep the rest of the CSP tight.
6. **Local model friction.** CORS origin setting (Ollama, vLLM), Chrome loopback
   permission prompt, Firefox 151 prompt, unknown Safari behaviour, https-to-http
   mixed content. A good "Test connection" screen is the real fix.
7. **In-browser limits.** Chrome AI has no tool use and needs 22 GB disk; WebGPU absent
   in Firefox and some Linux setups; big first download; small models call tools
   badly. Label them "demo quality", feature-detect, never auto-select.
8. **Provider drift.** CORS, model ids, prices and OpenRouter free models change weekly.
   Re-run the CORS probe and the price query on submission day.
9. **Model quality for tool calls.** Prices above are not a quality ranking. Run one
   scripted test (our network, 3 tools) against each preset model and keep a pass list.
10. **Streaming limits on Vercel functions** (duration, buffering) for the proxy:
    test a 60 s stream in production (unverified for current plan limits).
11. **Version churn.** AI SDK 7 is ESM-only with fast patch releases; if used at all,
    pin an exact version.
