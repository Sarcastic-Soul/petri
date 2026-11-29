# Free LLM providers: a $0 plan for Petri

Researched 2026-11-29. Deadline 2027-01-11, site live and free until 2027-01-18.
Sources: official docs where I could fetch them, secondary trackers where not.
Tags: (official) = vendor page fetched today. (user) = read from the user's own AI Studio page.
(secondary) = blog or tracker, may be stale. (unverified) = one weak source or none.
CORS = unauthenticated OPTIONS preflight with `Origin: https://example.vercel.app`, run today.
No key was sent. No sign-up was done.

## 1. The $0 plan

Big finding first: **GitHub Models is dead** (retired 2026-07-30), and **Cerebras and Mistral
no longer have a no-card free API** (details in section 3). Do not plan on those three.

### Roles and daily budgets (Google, one project, free tier, per day)

Quotas are per project, not per key (official). They look per model (official: "limits vary by model").
Gemini numbers below are from the user's account (user).

| Role | Model | Limit | What it gives per day |
|---|---|---|---|
| Cheap target + bulk evaluator | Gemma 4 31B (`gemma-4-31b-it`) | 30 RPM, 16K TPM, 14.4K RPD | TPM is the wall, not RPD. 6k-token prompts: ~2.7 calls/min, ~3,800/day. 9k: ~1.8/min, ~2,560/day. 10k: ~1.6/min, ~2,300/day (24h nonstop). Gemma 4 26B-A4B has the same limits (secondary) and is a second pool if limits are per model (unverified). |
| "Big" baseline + mutator | Gemini 3.5 Flash-Lite and 3.1 Flash-Lite | 15 RPM, 250K TPM, 500 RPD each | 500 calls/day each, 1,000 combined if per model (likely, not proven). Tokens are no problem (250K TPM = 27 calls of 9k per min). RPM 15 is the cap. |
| "Try it now" default | Flash-Lite x2, then fallback chain (section 1.3) | as above | ~1,000 calls/day, 30 RPM, 500K TPM combined. |
| Better baseline (maybe) | Gemini 3.8 / 3.6 Flash | "varies by account" (official); one blog says 20 RPD (secondary) | Look at your AI Studio page. If it is under ~100 RPD, use it only for a handful of baseline calls. |

Honest note: Flash-Lite is "bigger" than Gemma 4 31B only on paper. For a clear big-vs-small gap
in the report, use Flash-Lite as the big one and Gemma 4 26B-A4B (or 31B) as the small one, and say so.

### 1.1 Plan (a): Petri's own evolution runs

A run = 1,000-1,600 calls, ~6-10k input, ~1k output. Say 1,300 calls, 9k input (about 11.7M tokens).

- Put ~85% of calls (target + evaluator) on Gemma 4 31B. Put ~15% (baseline, mutator, ~200 calls) on Flash-Lite.
- Gemma side: 1,100 calls / 1.8 per min = ~10 hours. So **about 1 to 2 runs per day per project**, and about 1 if you only run overnight.
- TPM counts input tokens (secondary, developersdigest). Output (~1k) should not count. Unverified for Gemma.
- Shrinking helps a lot. Prompts of 3k tokens: ~5.3 calls/min, ~7,600 calls/day (RPD 14.4K only binds
  below ~1.1k tokens). That is 4-5 full runs a day. Cut prompt size (short fact lists, trimmed tool
  schemas, one page of context per probe) before cutting the check set. Cutting the check set cuts calls per run
  linearly. Both help.
- Calendar view: now to Jan 11 is 43 days. At ~1.5 runs/day that is ~60 runs. More than enough.
  **Do the real runs before submission, store results in Neon, and let judges replay them.** Live "start run" for
  visitors is a small run (about 50-100 calls) or BYOK only.
- Overflow pools for runs (not for judges): Alibaba Model Studio 1M free tokens per model for 90 days
  (about 110 calls of 9k per model; many models), DeepSeek one-time ~5M tokens (secondary, expires in 30 days),
  Z.ai GLM-4.7-Flash (free, 1 concurrent, unverified daily cap), OpenRouter `:free` (only 50/day). Your own
  laptop with Ollama or llama.cpp is the true $0 and unlimited fallback for runs (no CORS issue, server-side).

### 1.2 Plan (b): "Try it now" for judges (50-500 chats/day)

One chat can fire up to 24 model calls (llm_connectivity.md). Plan for ~3-5 calls per chat on average:
500 chats = 1,500-2,500 calls. That is more than the Flash-Lite pair (1,000/day). So:

- Cap per visitor (for example 20 calls per 10 min, 60 per day) and a global daily counter in Upstash.
- Do not use Gemma 4 31B as the main judge model. 16K TPM means two judges at once get 429.
  Use it as overflow only, and only with short prompts.
- Keep **separate quotas for runs and for judges**. Runs use Gemma + trial credits. Judges use Flash-Lite pair first.
  Stop all evolution runs on Jan 8 so judges have the full pool.

### 1.3 Server-side fallback chain for `/api/llm` (try in order, skip on 429/5xx for 60 s)

1. `gemini-3.5-flash-lite` (Google key A, free project, no billing)
2. `gemini-3.1-flash-lite` (same key; separate model quota)
3. `gemma-4-31b-it` (same key; only if prompt under ~6k tokens)
4. Groq `openai/gpt-oss-120b` (30 RPM, 1K RPD but **200K TPD**: only ~20 calls of 9k, more with short prompts)
5. Cloudflare Workers AI (`@cf/openai/gpt-oss-120b` or Gemma 4 26B-A4B): 10K neurons/day, roughly tens of calls
6. Z.ai `glm-4.7-flash` (1 concurrent; no CORS so server only)
7. OpenRouter `google/gemma-4-31b-it:free` (50/day total across all free models)
8. Return plain-text 429: "Free demo quota used up. Add your own key (free options below)."

Use round-robin inside step 1-2 (alternate), so both quotas drain evenly. Different providers = different
terms and different logging. Show the model name in the UI so judges know which one answered.

### 1.4 Plan (c): visitors' own free options (BYOK from the browser)

All of these passed our CORS check, give a free key, need no card (unless noted):
- **Google AI Studio key** (Flash-Lite 500 RPD, Gemma 4 14.4K RPD). Best one. Sends data to Google (training).
- **Groq** (gpt-oss-120b free plan; card not required per forum, verify).
- **OpenRouter** free models (OAuth PKCE; 50/day, 1,000/day after buying 10 credits).
- Cohere trial key (1,000 calls/month, non-commercial): fine for a visitor tinkering, weak.
- Hugging Face router: free users have NO monthly credit now (section 3). Skip.
- Local: Ollama / LM Studio (needs `OLLAMA_ORIGINS`), WebLLM (Hermes-3 8B for tools), Chrome Prompt API (no tools).
- Not browser-callable (no CORS header): NVIDIA NIM, SambaNova, Z.ai, Ollama Cloud. Server proxy only, so not BYOK.

### 1.5 What to tell judges when free quotas run out

Plain text in the UI, no scary error: "The free demo ran out of model quota for today (resets at midnight
Pacific for Google, 00:00 UTC for others). You can still use Petri: (1) open the saved evolution runs and
replay them, (2) paste a free Google AI Studio key (2 minutes, no card), (3) connect OpenRouter, or
(4) run a model in your browser." Always keep the replay of stored runs working. It costs nothing.

### 1.6 ToS risks, plain

1. **Google free tier and a public app.** Free ("Unpaid Services") content may be used to improve Google
   products and read by human reviewers. Terms say do not submit sensitive or personal data. Add a notice in
   the demo: "Demo chats go to Google's free API and may be reviewed."
2. **EU/UK/Swiss visitors.** Google terms say that when API clients are available to users in the EEA,
   Switzerland or UK, you may use "only Paid Services" (official, aistudio.google.com/docs/terms). A public demo
   open to everyone arguably breaks this on the free tier. Risk is low for a hackathon but real. Options:
   geo-block EEA/UK/CH from "Try it now" (Vercel gives `x-vercel-ip-country`) and show the BYOK path. I recommend this.
3. **18+ clause.** Clients must not be aimed at under-18s. Petri is a developer tool. Fine.
4. **Several Google projects to multiply quota.** Limits are "per project, not per API key" (official). The page
   neither allows nor bans extra projects. I did not read the full Gemini API Additional Terms for an anti-
   circumvention clause (unverified). Do not plan on it. Abuse detection could kill the key mid-judging.
5. **Never link billing to the free project.** A project with a card linked can be charged after the free limit
   (secondary, kocpc). Use a new project with no billing for the demo key.
6. **Others:** Cohere trial = non-commercial only. NVIDIA = prototyping only. SambaNova free models are
   "Preview ... not for production" (official). OpenRouter free routes may log prompts for training (secondary).
   Z.ai is China-hosted. Check each before routing judge chats there.
7. **Soft guarantees.** Google: "limits are not guaranteed and actual capacity may vary" (official).
   Re-check the AI Studio page on Jan 10 and Jan 17. Take a screenshot for the submission notes.

## 2. Summary table

Limits are free tier. "TC" = tool calling. "OAI" = OpenAI-compatible. Card = card needed for the free tier.

| Provider | Free limits | TC | OAI | CORS | Card | ToS / notes |
|---|---|---|---|---|---|---|
| Google Gemma 4 31B / 26B-A4B | 30 RPM, 16K TPM, 14.4K RPD (user) | unverified, test it | yes | ok | no | Free data used for training; EEA rule |
| Google 3.5 / 3.1 Flash-Lite | 15 RPM, 250K TPM, 500 RPD each (user) | yes (tools, secondary) | yes | ok | no | same; 3.1 Flash-Lite ends 2027-05-07 |
| Google 3.8 / 3.6 Flash | "varies by account"; blog says 20 RPD | yes | yes | ok | no | check your page |
| Groq | 30 RPM, 1K RPD, 8K TPM, 200K TPD (gpt-oss-120b, qwen3.8-27b) | yes (gpt-oss) | yes | ok | no (forum) | org-level limits; TPD tiny |
| Cerebras | none free any more; one-time credit needs card | yes | yes | ok, errors unreadable | **yes** | skip |
| Mistral | free mode: no API keys without billing (official page) | yes | yes | ok | **billing** | skip; sources conflict |
| OpenRouter `:free` | 20 RPM, 50/day (1,000 after 10 credits) | yes | yes | ok | no | may log prompts |
| GitHub Models | **retired 2026-07-30** | - | - | - | - | gone |
| Cloudflare Workers AI | 10,000 neurons/day, resets 00:00 UTC | some models | yes | no (405) | no | server only |
| NVIDIA NIM | ~1,000 credits, 40 RPM (forum) | yes | yes | **no ACAO** | no (dev program) | prototyping only |
| Hugging Face providers | free users: $0 monthly (PRO $2) | yes | yes | ok | pay to use | skip |
| SambaNova | 20 RPM, 20 RPD, 200K TPD (gpt-oss-120b, Gemma 4 31B) | yes | yes | **no ACAO** | no | preview only |
| Cohere trial | 20 RPM, 1,000 calls/month | yes | yes (compat) | ok | no | non-commercial (secondary) |
| Together / Fireworks | signup credits ended (secondary) | - | yes | ok | yes | skip |
| DeepInfra | no free tier found | - | yes | ok | - | skip |
| Chutes | paid ($3/mo+) per Feb 2026 notice | - | yes | ok | yes | skip |
| Ollama Cloud | small monthly pool, 1 concurrent; no starter credits per one guide | yes | partial | no | no | skip |
| Pollinations | free keyed tier, limits unclear | some | yes | ok | no | unverified |
| LLM7 | free, limits unpublished | some | yes | ok | no | may end any time |
| Scaleway | 1M free tokens (FAQ, 2026-04) | yes | yes | ok | **yes** (account) | EU hosted |
| Alibaba Qwen intl | 1M tokens per model, 30-90 days, Singapore | yes | yes | ok | account | expires |
| Z.ai GLM-4.7-Flash | free, 1 concurrent | yes | yes | **no ACAO** | no | China-hosted |
| Moonshot / Kimi | no free tier found | - | yes | ok | - | skip |
| DeepSeek | ~5M one-time tokens, 30 days (secondary) | yes | yes | ok | no (secondary) | not on official pricing page |
| Otari | $2 credit (user); hosted is wallet-based | yes | yes | ok | - | spend on Opus-class check only |
| Kluster | nothing found | - | - | - | - | unverified |
| WebLLM / Chrome AI | free, local | WebLLM yes (Hermes) / Chrome no | partly | n/a | no | see llm_connectivity.md |

## 3. Per-provider details

### Google Gemini API and Gemma (first choice)

- Models free of charge (official pricing page): Gemini 3.8 Flash, 3.6 Flash, 3.5 Flash-Lite, 3.1 Flash-Lite,
  3 Flash Preview, 2.5 Flash-Lite, Gemma 4 31B and 26B-A4B. Gemini 4 Hydrogen shows free; Carbon/Argon/Neon,
  3.1 Pro Preview and image models are paid only. 2.5 Pro and 2.5 Flash are deprecated (2.5 Flash routes
  to 3.5 Flash-Lite on 2026-12-01). https://aistudio.google.com/docs/pricing , https://aistudio.google.com/docs/models
- Limits: the public docs no longer print per-model free numbers. They send you to AI Studio.
  (user) Flash-Lite 3.5 and 3.1: 15 RPM / 250K TPM / 500 RPD. Gemma 4 31B: 30 RPM / 16K TPM / 14.4K RPD.
  A tracker (freeinference.dev, verified 2026-11-29) shows the same, and the same for 26B-A4B, with 256K context.
  Older blogs say Gemma 4 was 15 RPM / 1,000-1,500 RPD (April-August 2026). The 14.4K figure is newer. Trust (user).
- Rules (official https://aistudio.google.com/docs/rate-limits): per project not per key; any one limit trips a 429;
  RPD resets midnight Pacific; "not guaranteed"; preview/experimental models are tighter; Free tier needs an
  active project, some need verification. Paid Tier 1 = link a billing account (do not, for the demo project).
- Per model or shared? Official says "limits vary by model". Google has historically counted per model. Test:
  burn 15 calls on 3.5 Flash-Lite in a minute, then call 3.1 Flash-Lite. If it works, quotas are separate.
- **Tool calling on Gemma: unverified.** The OpenAI-compatible page (official) documents `tools`/`tool_choice`
  but lists only Gemini models, no Gemma. A tracker lists Gemma 4 as "vision" only, Gemini Flash as "tools, vision".
  Google's own Gemma 4 guide covers function calling for local use (Hugging Face). Hosted Gemma 3 refused tools
  on the Gemini API. One call with `tools` against `gemma-4-31b-it` settles it (see 4). Plan B: the runtime's
  emulated tool mode (JSON in prompt) or use Flash-Lite for any tool-heavy step.
  Anecdote: HF users report weak multi-round tool use on the 31B (secondary).
- OpenAI endpoint: `https://generativelanguage.googleapis.com/v1beta/openai/` (official). CORS: preflight 200,
  reflects origin, allows `authorization,content-type`. OpenAI library support is "beta". Gemini 3+ reasoning
  cannot be turned off (official), so Flash-Lite spends hidden thinking tokens. Output tokens still free, but
  latency goes up.
- Terms: see 1.6. Region: India works for your key (user). Whether every visitor country is "available" is
  unverified; EEA/UK/CH rule is the one that matters.
- Expiry: none (free tier is permanent). `gemini-3.1-flash-lite` shuts down 2027-05-07 (secondary, awesome-free-llm-apis).

### Groq
- Official limits page now shows only Developer-plan numbers; free numbers come from secondary sources:
  gpt-oss-120b, gpt-oss-20b, qwen3.8-27b: 30 RPM, 1K RPD, 8K TPM, 200K TPD. Developer plan shows the same
  rows, and the page says check `/settings/limits`. Limits are per organisation.
  https://console.groq.com/docs/rate-limits , https://github.com/mnfst/awesome-free-llm-apis (secondary)
- 8K TPM means a 9k prompt does not fit at all on the free plan. Useful only for short prompts. Tool calling: yes on gpt-oss.
- Endpoint `https://api.groq.com/openai/v1`. CORS ok. Card: not needed (Groq community forum, secondary).
- Models (official): llama-3.1-8b-instant, llama-3.3-70b-versatile, gpt-oss-120b/20b, plus previews
  (minimax-m2.7, qwen3.8-27b, muse-spark-open).

### Cerebras
- Official limits page: Free Trial tier lists gpt-oss-120b at 5 RPM, 90K total TPM, 1M tokens/day, and qwen-3.8-27b
  at 300 RPM. But "no standing free tier"; new accounts get a one-time credit (about $5, 30 days)
  that needs a verified card (secondary). Dashboard-only; docs say check Cloud Console.
  https://inference-docs.cerebras.ai/support/rate-limits
- CORS ok on preflight, but error bodies lack CORS (llm_connectivity.md). Verdict: not $0 without a card. Skip.

### Mistral
- Old "Experiment" plan (phone-verified, free API, training on your data) appears gone: help pages 404 in
  search results, and Mistral's tier doc says Free mode "doesn't include API access"; keys need billing
  activation. Third-party blogs still say a free API exists. Sources conflict, so assume NO.
  https://docs.mistral.ai/deployment/laplateforme/tier/ (official, fetched). CORS ok.

### OpenRouter `:free`
- 20 RPM; 50 requests/day with under 10 credits ever bought; 1,000/day after. UTC day. 429 on breach.
  https://openrouter.ai/docs/api-reference/limits (official).
- Free tool-capable models today (live `/api/v1/models?supported_parameters=tools`, free price):
  `google/gemma-4-31b-it:free`, `google/gemma-4-26b-a4b-it:free` (262k), `nvidia/nemotron-3-ultra-550b-a55b:free`,
  `nvidia/nemotron-3.5-lightning:free`, `nvidia/nemotron-3.5-super-vl:free`,
  `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` (1M or 256k), `baidu/ernie-5.5-flash-preview:free`,
  `liquid/lfm-3-1.7b:free`, `particle-ai/particle-1:free`, `recursive/flint-v1.0:free`.
- Use: BYOK path and last-resort fallback only. 50 calls/day is nothing for a run. Free providers may log prompts.
  Spending 10 credits ($10) lifts to 1,000/day, but that is not $0.

### GitHub Models
- Retired 2026-07-30. Playground, catalog, inference API and BYOK are gone for all customers.
  https://docs.github.com/en/github-models/prototyping-with-ai-models ,
  https://github.blog/changelog/2026-07-30-github-models-is-now-retired/ . Do not use.

### Cloudflare Workers AI
- 10,000 neurons/day free, reset 00:00 UTC. Over the limit on the Free plan: calls fail with an error (no bill).
  Paid is $0.011 per 1,000 neurons. https://developers.cloudflare.com/workers-ai/platform/pricing/ (official)
- OpenAI-compatible base: `https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1` with `/chat/completions`;
  `/responses` for gpt-oss only, non-stream (official). Function calling: models with a function-calling flag
  in the catalog, example Hermes-2-Pro-Mistral-7B (official). Models listed in secondary: Llama 3.3 70B fp8,
  Llama 4 Scout, gpt-oss-120b, Gemma 4 26B-A4B, GLM-4.7-Flash, Mistral Small 3.1.
- My estimate (unverified, from list price): 10K neurons is roughly 30 calls of 9k/1k on gpt-oss-120b. Small
  models stretch further. CORS: OPTIONS gave 405; treat as server-only. Worth it as a quiet extra pool.

### NVIDIA build.nvidia.com / NIM
- Community-reported: 1,000 credits and 40 RPM, 429 under agent load; NVIDIA cannot raise limits for free personal
  accounts; free use is prototyping only (NVIDIA forum threads, secondary/unverified; no official page found).
  Needs NVIDIA Developer Program membership. Endpoint `https://integrate.api.nvidia.com/v1`.
  CORS: preflight returned 200 with no `Access-Control-Allow-Origin` = blocked in browsers. Server-side only,
  and production is not allowed. Use only for dev runs, never for the public demo.

### Hugging Face Inference Providers
- Free users: no monthly credit; they must buy credits. PRO gets $2/month. Router: `https://router.huggingface.co/v1`
  (CORS ok). https://huggingface.co/docs/inference-providers/pricing (official). Not $0. Skip.

### SambaNova Cloud
- Free tier = no payment method linked. Official free-tier table: `gpt-oss-120b` and `gemma-4-31B-it`, each
  20 RPM, **20 RPD**, 200K TPD. Preview models, "not for production". Developer tier (card) 20M TPD.
  https://docs.sambanova.ai/docs/en/models/rate-limits (official). Endpoint `https://api.sambanova.ai/v1`.
  CORS: no allow-origin header on preflight. Gives ~20 calls/day. Fun to try, useless for volume.

### Cohere
- Trial key: 1,000 API calls/month, 20 RPM on chat models (official https://docs.cohere.com/docs/rate-limits).
  The official page does not mention it, but trackers say "non-commercial use only" (secondary). Command A etc.
  OpenAI-compat: `https://api.cohere.ai/compatibility/v1`, CORS ok. Not for a public demo.

### Together / Fireworks / DeepInfra
- Together: help center (updated 2026-06) says no free trial; docs still mention $25 (stale). Fireworks: $1 signup
  credit reportedly dropped 2026-10-22 (secondary). DeepInfra: no free tier found. All three pass CORS.
  Treat as BYOK-only, paid.

### Chutes
- Subscription from $3/month or pay-as-you-go; free tier reportedly ended 2026-02-27 (secondary, conflicting
  aggregators). Not free.

### Ollama Cloud
- Aug 2026 pricing change removed session/weekly limits. Free plan: small monthly usage on starter models,
  1 concurrent model; one guide says no starter credits (secondary). API `https://ollama.com/api`; no structured
  outputs on cloud models (official). OpenAI path gave 405 on preflight. Says it does not train on your data.
  Not a reliable pool. https://docs.ollama.com/cloud , https://ollama.com/blog/transparent-pricing

### Pollinations, LLM7, Kluster
- Pollinations: new gateway `gen.pollinations.ai` with keys and a balance; OpenAI path `/v1/chat/completions`;
  CORS ok. Free amounts unclear (unverified). Older anonymous endpoint reportedly ~1 request per 15 s.
- LLM7.io: `https://api.llm7.io/v1`, no key for "turbo" models, limits unpublished, could end without notice
  (secondary). CORS ok. Not for a demo you must keep up.
- Kluster: no information found (unverified).

### Scaleway
- Official FAQ (validated 2026-04-13): first 1,000,000 tokens free on token-billed models, then billed.
  Separate EUR 100 credit for Business accounts, valid 30 days (secondary-ish signup page). Needs an account
  and probably a card. CORS ok (`api.scaleway.ai`). Only ~110 calls of 9k. Skip.

### Alibaba Cloud Model Studio (Qwen, international)
- 1M tokens per model for new users, valid 90 days from activation (or 30-90 depending on when you registered),
  Singapore region (Chinese page) vs Beijing (llms.txt): conflict. No second grant for re-registering.
  https://help.aliyun.com/en/model-studio/new-free-quota (official). OpenAI-compatible:
  `https://dashscope-intl.aliyuncs.com/compatible-mode/v1`; CORS ok (reflects origin). Card at signup: unknown.
- Use for runs only. Activate close to Dec 1 so it is still valid on Jan 18. Billing starts after the quota unless
  you set a stop; make sure auto-pay is off.

### Z.ai (Zhipu) GLM
- GLM-4.7-Flash priced Free on the official pricing page (https://docs.z.ai/guides/overview/pricing).
  Trackers: 1 concurrent request, no card, overseas phone ok; ~1,000 requests/day claimed (secondary, unverified).
  International base `https://api.z.ai/api/paas/v4`. CORS: no allow-origin header. GLM-4.5-Flash retired. Server-side only.

### Moonshot / DeepSeek
- Moonshot Kimi: no free tier found; CORS ok (`api.moonshot.ai`). DeepSeek: ~5M one-time tokens, ~30 days, no
  card (secondary; not on the official pricing page, so confirm in the console). CORS ok.
  DeepSeek tokens last 30 days: sign up around Dec 18 to cover Jan 18.

### Otari
- Hosted (otari.ai) is wallet-billed per token; early access in waves (secondary). Free voucher is gone and the
  user has $2 (PLAN.md). CORS ok on `api.otari.ai/api/v1`. $2 is about 1,500 Haiku-5.5-class turns. Keep it for the
  required Otari connector demo, not for runs.

### Local and in-browser (the $0 floor)
- Ollama / llama.cpp on your own machine for runs: unlimited, no ToS issue, tools work with the right model.
- Visitors: WebLLM Hermes-3 8B (native tools), Qwen3 with emulation, Chrome Prompt API (no tools yet).
  Details and browser rules: research/llm_connectivity.md sections 2.5-2.6.

## 4. Do these before relying on the plan (about 15 minutes, using your own key, server-side only)

1. One call to `gemma-4-31b-it` with a `tools` array through `/v1beta/openai/chat/completions`. If it errors,
   Gemma is plain-text only; use the emulated mode.
2. Quota split test: 3.5 vs 3.1 Flash-Lite (above). Read the AI Studio page again for 3.8 / 3.6 Flash RPD.
3. Measure real prompt size with `usage.prompt_tokens`. TPM math in 1.1 depends on it.
4. Create the demo key in a new Google project with no billing. Keep the run key and the judge key in separate
   projects (different keys do not share quota only if they are in different projects; same project = shared).
   Two projects for two different jobs (runs vs judges) is a normal use, not quota stacking. Still unverified vs ToS.
5. Re-run the CORS probe and re-read the AI Studio limits on Jan 10 and Jan 17.
