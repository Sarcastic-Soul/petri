# Protocols, evolution tools, evals, cheap models: research for Petri

Researched 2026-11-29. Deadline 2027-01-11. Prices and versions were pulled live today (npm, PyPI, GitHub API, OpenRouter API) unless marked "unverified". Many web pages disagree on dates; where they do, I say so.

## What this means for Petri

### What to support (cheap, raises the "uses the spec" story)

1. **Keep the repo's own artifacts as the core**: `agent-manifest.json`, `<net>.network.json`, CORS. The repo README says agent networks "can call MCP and WebMCP tools", but its FAQ says WebMCP is future work and "sites built with the skill do not support it yet" (README FAQ, spec section 7). So WebMCP is open ground.
2. **WebMCP: expose Petri's own actions as tools (about 1 day).** Register 3-4 tools on the Petri page: `score_network(url)`, `evolve_step`, `get_pareto`, `export_network`. Use `document.modelContext.registerTool()` and feature-detect, falling back to `navigator.modelContext`. For other browsers, load the `@mcp-b/global` polyfill (6.2.0, MIT, 2026-11-10). The API moved in 2026 (see topic 1), so code defensively and say so in the README. For the demo use the Chrome flag `chrome://flags/#enable-webmcp-testing`. An origin-trial token is optional.
3. **Also expose each tuned site's front agent as one WebMCP tool** (`ask_agent`) so a browser agent can use the evolved network. That makes "optimized for cheap model" visible to other agents.
4. **A2A Agent Card: publish a static `/.well-known/agent-card.json` (about 2 hours).** The spec already says a site MAY do this. A2A is v1.0 (stable, March 2026). A static card is honest only if we say "discovery card, no live A2A endpoint". Do not claim A2A execution.
5. **NANDA Index (judge Raskar's project, listed in the Devpost resources): register the Petri site and each evolved network (about 2 hours).** In late 2026 NANDA Index stores AI Catalog / A2A Agent Card style records (not only "AgentFacts"). API is public (`POST /api/v1/orgs`). Do the A2A card first, then register it. Verify the current schema at the NANDA repo before relying on it.
6. **Skip or only mention**: AG-UI (needs an event stream server), NLWeb (Python server plus vector store), MCP Apps (UI inside chat hosts, not our target), agents.json (could not verify status), llms.txt (add a 10-line file only for completeness; about 97% of llms.txt files get no AI requests per Ahrefs). MCP server: a static browser site cannot host one; we can be an MCP client only.

### What to reuse (do not build)

- **Reflective prompt evolution (GEPA idea)**: write our own loop in plain JS, about 200-300 lines: run network on tasks, collect failures plus text feedback, ask an LLM to rewrite instructions, keep a Pareto set. Cite GEPA. No Python dependency, so it runs in browser or Node.
- **JS options if we prefer a library**: `@ax-llm/ax` (25.4.15, Apache-2.0, "DSPy for TypeScript", README lists GEPA, MiPRO, ACE; I did not check its GEPA API), `dspy.ts` (2.3.1, MIT, community, "inspired by DSPy"). Both are risk: check the API before betting on them.
- **Python baseline for credibility**: run `dspy.GEPA` (DSPy 3.5.0) or `gepa` on one network as an offline baseline, same budget, and show Petri's multi-objective result next to it. This answers "isn't this just GEPA".
- **Evals**: `promptfoo` 0.126.0 (Node, MIT) for the injection test runner and red-team plugins, if it can drive our `Engine` through a custom provider (not verified; test early). Otherwise write plain deterministic checks.
- **Attack templates**: AgentDojo (MIT) and InjecAgent (MIT) are safe to borrow from with credit. WASP is CC BY-NC 4.0, so cite its categories and write our own text. Prefer our own short canary-style injections hidden in the site's own pages.
- **Models**: use OpenRouter ids from topic 4. Develop on free or near-free models, report on a mid model.

### How to position

- Headline stays cost: "same accuracy on a model 20-40x cheaper, and fewer successful injections". On list price the cheap side is easy (topic 4). The hard and valuable part is holding accuracy, so show held-out numbers.
- **Prior art is real, so do not claim "first prompt optimizer".** GEPA/DSPy already show "cheaper model, same quality" (Databricks "90x cheaper to serve", Shopify "75x cheaper", Dropbox, Instacart multi-agent). Claim the substrate and the target, not the idea:
  1. The genome is a **public, data-only Neuro SAN network** (instructions, sub-agents, wiring, tool descriptions), not a Python program.
  2. The loop and the result run **in the browser or Node**, no server, output is a **PR-able JSON diff** with lineage.
  3. Objectives are **cost per visitor, accuracy, injection resistance** together, shown as a Pareto front.
  4. Target is a **cheap or in-browser model** that a visitor runs, which matches the spec's "visitor's own router and key" idea.
- **Co-evolution is not new either.** Papers in 2026: CoDeL (2609.34463), AgentSafeEvo (2610.19422), CoER (2609.07529), SafeCoEvo (2609.36580), PI-Hunter (2606.12737, evolutionary red team). The first two and SafeCoEvo use RL or weight updates. Our angle is narrower: **text-only attacker prompts vs text-only defences in a public network file, with no training**. Say that, and cite them.
- Closest products: Opik Agent Optimizer (GEPA, evolutionary, HRPO), Databricks Agent Bricks (GEPA inside), Braintrust Loop, Nous Hermes Agent self-evolution. None targets open agentic websites or public network files.

### What to cite (shows we know the field)

- GEPA: Agrawal et al., arXiv 2507.19457, ICLR 2026 oral. And `optimize_anything`, arXiv 2605.19633 (May 2026).
- DSPy / MIPROv2 (Opsahl-Ong et al., 2406.11695). TextGrad (Yuksekgonul et al., 2406.07496). EvoPrompt (2309.08532). Promptbreeder (2309.16797). AFlow (2410.10762). ADAS (2408.08435). MaAS (2502.04180). AlphaEvolve (DeepMind, 2025). ShinkaEvolve (Sakana, 2509.19349, ICLR 2026). OpenEvolve (open AlphaEvolve). The arXiv ids for the older ones are from memory; check each before printing.
- Judges' own work: Meyerson, Miikkulainen et al., "Language Model Crossover" (2024); Miikkulainen et al., book "Neuroevolution: Harnessing Creativity in AI Agent Design" (2025); Liang, Waldner, Miikkulainen "Values Shape What Self-Improving Coding Agents Build" (2611.23067, 17 Nov 2026, instruction file steers a self-improving agent); TerraLingua (2603.16910, Hodjat, Miikkulainen, Meyerson et al.); Cognizant Agent Network Designer (hosted BYOK version launched 2026-08-31) and LMX Brainstorming (evolutionary AI plus Neuro SAN agents).
- Protocols: A2A v1.0, MCP 2026-07-28, WebMCP draft, NANDA Index (IETF draft draft-raskar-agentic-web-federated-resolution-02).
- Honest limits: cite that LLM judges are biased (verbosity, style, self-preference), and that we use deterministic checks plus a held-out split.

### Risks to keep in mind

- WebMCP API is moving; the Chrome origin trial dates are reported differently by different sources.
- BFCL and similar tool-call leaderboards are noisy (Epoch AI rates BFCL v4 "flawed"), so do not quote them. Measure our own.
- WebLLM function calling is weak (see topic 4). An "in-browser model" demo should be a bonus, not the core claim.
- GEPA needs about 3x the LLM calls of MIPROv2 in one report, so optimization cost is not free. Report our own search cost honestly (planned $6-10).

---

## 1. Agent web protocols (state as of 2026-11-29)

### WebMCP
- W3C Web Machine Learning Community Group draft, not a W3C standard, not on the standards track. Co-edited by Google and Microsoft. First proposed Aug 2025; first draft Feb 2026; API-changing draft 2026-07-21 (Spronta, July 2026).
- Chrome: origin trial "from Chrome 149" (Chrome docs page, published 2026-05-18, updated 2026-10-07, which gives no end date). Secondary blogs say the trial runs 149 to 156 and a later one says extended to 162 (unverified). A flag preview existed earlier (Chrome 146 Canary). Local test flag: `chrome://flags/#enable-webmcp-testing`.
- API shape: `registerTool({name, description, inputSchema, execute})`; abort signal unregisters; an `exposedTo` option for cross-origin; permissions policy `tools`. Entry point moved: spec repo now uses `document.modelContext`; Chrome 150 deprecated `navigator.modelContext` but the trial ships both. `provideContext` was removed from the trial (DEV post, unverified). Declarative HTML-form API is only being explored, not in the spec yet. Edge: experimental (sources differ: Edge 147 flag vs origin trial Edge 150 ending 2027-03-30, unverified). Firefox and Safari: in discussions only.
- Consumers: Gemini in Chrome is the first; no mainstream agent called WebMCP tools as of the May 2026 audit cited. So the benefit now is a demo and a spec story, not real traffic.
- Polyfills: `@mcp-b/global` 6.2.0 (full runtime plus MCP bridge, MIT) and `@mcp-b/webmcp-polyfill` 6.2.0 (core only), repo `WebMCP-org/npm-packages` (MIT, active today). Third-party tiny polyfills exist (unverified).
- Sources: https://developer.chrome.com/docs/ai/webmcp , https://github.com/webmachinelearning/webmcp , https://www.spronta.com/blog/state-of-webmcp-july-2026/ , https://github.com/WebMCP-org/npm-packages

### MCP
- Latest spec: **2026-07-28** (released 2026-07-28; 2025-11-25 is "previous stable"). Main changes: stateless core (no `initialize` handshake, no `Mcp-Session-Id`; each request carries version and capabilities in `_meta`); `server/discover`; Multi Round-Trip Requests (SEP-2322) replace server-initiated elicitation and sampling (server returns `input_required`, client retries with answers); required `Mcp-Method`/`Mcp-Name` headers; cacheable list responses (`ttlMs`); Tasks moved out of core to an extension `io.modelcontextprotocol/tasks`; extensions framework (MCP Apps `io.modelcontextprotocol/ui`, Enterprise Managed Authorization); auth hardening (RFC 9207 `iss` check, Client ID Metadata Documents preferred over DCR); Roots, Sampling, Logging and legacy HTTP+SSE deprecated (12-month window). A roadmap target of 2027-03-30 is cited.
- MCP Apps (SEP-1865): `ui://` resources rendered in a sandboxed iframe by the host; extension spec "2026-01-26" is stable; supported in Claude, ChatGPT, VS Code, Goose (reports). Not relevant for a browser-run agent site.
- Server Cards (SEP-2127; `/.well-known/mcp/server-card.json` vs `/.well-known/mcp.json`; sources disagree): optional, unsettled. AI Catalog at `/.well-known/ai-catalog.json` is also proposed.
- SDK versions: `@modelcontextprotocol/sdk` 1.32.2 (npm, 2026-10-23), Python `mcp` 2.3.0 (2026-10-02).
- The Cognizant spec cites 2025-11-25 auth docs. For a static site this matters little.
- Sources: https://blog.modelcontextprotocol.io/posts/2026-07-28/ , https://modelcontextprotocol.io/community/seps/1865-mcp-apps-interactive-user-interfaces-for-mcp , https://modelcontextprotocol.io/seps/2127-mcp-server-cards

### A2A (Linux Foundation)
- v1.0, first stable spec, March 2026 (LF press release April 2026: 150+ organizations). Donated to LF 2025-06-23. Joined the Agentic AI Foundation (blog 2026-08-27). Agent card at `/.well-known/agent-card.json`. SDKs: `a2a-sdk` 1.3.1 (PyPI, 2026-11-17), `@a2a-js/sdk` 1.3.0 (npm, 2026-09-29).
- The Cognizant spec says a site MAY publish a card; their loader does not read it. I did not verify v1.0 card field names; read the spec page first.
- Sources: https://a2a-protocol.org/latest/ , https://www.linuxfoundation.org/press/a2a-protocol-surpasses-150-organizations-lands-in-major-cloud-platforms-and-sees-enterprise-production-use-in-first-year

### AG-UI
- CopilotKit's agent-to-frontend event protocol. `ag-ui-protocol` 1.0.0 (PyPI, 2026-09-17), `@ag-ui/client` 1.0.5. CopilotKit raised $27M Series A on 2026-05-05. Claims of Google, Microsoft, Amazon, Oracle support come from CopilotKit (self-reported). Needs an agent backend streaming events. Skip. Source: https://www.copilotkit.ai/blog/ag-ui-is-redefining-the-agent-user-interaction-layer

### NANDA Index / AgentFacts
- Papers: "Beyond DNS" (arXiv 2507.14263), registry survey (2508.03095). New: MIT Media Lab article 2026-10-24 "NandaIndex", with Cisco and Google collaborators. Repo `projnanda/nanda-index-v2` (Apache-2.0): a "switchboard" storing one AI Catalog record per organization, with A2A Agent Card, MCP card, DNS SVCB, SMB and personal entries. Public API `api.nandaindex.org` (register, resolve, search). Domain entries need a DNS TXT check; personal entries need email only. IETF draft: draft-raskar-agentic-web-federated-resolution-02.
- Sources: https://www.media.mit.edu/articles/nandaindex-making-ai-agents-discoverable-without-owning-a-domain/ , https://github.com/projnanda/nanda-index-v2 , https://nandaindex.org/

### NLWeb (Microsoft)
- Announced Build May 2025 (R.V. Guha). `/ask` returns Schema.org JSON; each instance is also an MCP server. Needs a Python server, an LLM provider and a vector store; no releases listed on the repo. 2026 status unclear (one catalog says "proposed"). Skip, maybe mention. Source: https://github.com/nlweb-ai/NLWeb

### llms.txt, agents.json, AGENTS.md
- llms.txt adoption in top sites is about 6-10% depending on study (Sep 2026); Ahrefs: 97% of files get no AI requests. AGENTS.md moved to the Agentic AI Foundation (LF) in Dec 2025. `agents.json`: no reliable 2026 status found. IETF individual draft for `agents.txt` (June 2026). Sources: https://www.ahrefs.com/blog/llmstxt-study/ , https://datatracker.ietf.org/doc/draft-car-agents-txt-wellknown/

## 2. Prompt and agent optimization / evolution

| Tool | Latest (live) | License | Runs where | Note for Petri |
|---|---|---|---|---|
| DSPy (stanfordnlp) | 3.5.0, 2026-11-10; 39k stars | MIT | Python | GEPA, RLM, Flex no longer experimental in 3.5.0. 3.4.1 (Oct 12) made `InstructionProposer` GEPA's default. Re-evaluate programs after upgrade. No JS SDK |
| GEPA (`gepa`) | 0.1.4, 2026-07-15; 7.6k stars | MIT | Python | Reflective text evolution with Pareto selection. ICLR 2026 oral. `optimize_anything` (Feb 2026 blog; arXiv 2605.19633) optimizes any text artifact incl. agent architectures. Community Go port; JS only as browser notebooks |
| MIPROv2 | in DSPy | MIT | Python | Bayesian search over instructions and demos |
| TextGrad | 0.1.8, 2025-03 (stale) | MIT | Python | Text "gradients". Not maintained recently |
| OpenEvolve | 0.4.1, 2026-11-02; 7.9k stars | Apache-2.0 | Python | Open AlphaEvolve for code; evaluator-driven |
| ShinkaEvolve (Sakana) | 0.0.8, 2026-11-13; 1.6k stars | Apache-2.0 | Python | Sample-efficient program evolution; ICLR 2026 |
| Ax (`@ax-llm/ax`) | 25.4.15, 2026-11-29 | Apache-2.0 | TS/JS (also other langs) | Lists GEPA and MiPRO. Check before use |
| dspy.ts | 2.3.1, 2026-11-09 | MIT | JS | Community, "inspired by" DSPy |
| EvoPrompt, Promptbreeder | papers (2023-24) | n/a | n/a | Genetic / self-referential prompt evolution. Cite, do not run |
| AFlow, ADAS, MaAS | papers (2024-25) | n/a | Python | Workflow/agent code search (MCTS, meta-agent archive, agent distribution). Closest to "evolve the network", but they evolve Python code, not a public data file. One June 2026 survey counts 50+ ADAS papers in early 2026 (preprints.org 202606.0238) |
| Neuro SAN | 0.7.27, 2026-11-19; Apache-2.0 | Apache-2.0 | Python | Defines networks in HOCON. Agent Network Designer generates a network once from a description; I found no evolutionary loop for Neuro SAN |

- **Cost-aware prompt work to cite**: CAPO (2504.16005, cost-aware, EvoPrompt plus racing), CROP (Google/Purdue, Apr 2026, output-length penalty), MemAPO (2603.21520), p1 (2604.08801). Decagon reports 4x prompt compression with length regularization via GEPA.
- **Cognizant AI Lab 2026 papers (alphaxiv list)**: mostly Evolution Strategies on LLM weights (2602.00170, 2602.03120, 2605.30148, 2608.12679 "Beyond the Best Guess", 2611.04113 "ES Paradox", 2611.29795), multi-agent (TerraLingua 2603.16910; "Semantic Uncertainty-Guided Orchestration" 2608.14707; Caesar 2604.20855). I found **no** Cognizant paper on evolving agent prompts or Neuro SAN networks. LEAF and Project Resilience did not turn up in search (not verified either way). That supports "no one is doing this for Neuro SAN networks".
- **Where Petri is different**: see "How to position". One-line version: GEPA/DSPy tune a Python program for one team; Petri tunes a public data-only agent network for cost and injection resistance and ships the diff as a PR.
- Sources: https://dspy.ai/ , https://github.com/gepa-ai/gepa , https://arxiv.org/abs/2605.19633 , https://github.com/stanfordnlp/dspy/releases , http://gepa.dev/guides/use-cases/ , https://www.databricks.com/blog/building-state-art-enterprise-agents-90x-cheaper-automated-prompt-optimization , https://www.alphaxiv.org/organizations/cognizant/papers , https://www.cognizant.com/us/en/ai-lab/neuro-san

## 3. Eval tooling and injection benchmarks

- **promptfoo** 0.126.0 (2026-11-18), MIT, Node, 27.8k stars, pushed today. OpenAI announced it would acquire it on 2026-03-09; the repo is still MIT and active. Red team: reported 155 plugins; `indirect-prompt-injection` plugin injects payloads into a named variable (for example `{{context}}`) and fails the test if the model follows them. Strategies include base64, homoglyph, jailbreak, meta-agent, tree. I did not confirm that a custom JS provider can drive our browser `Engine`; test this in the kill-test week. Docs: https://www.promptfoo.dev/docs/red-team/plugins/indirect-prompt-injection/
- **Inspect AI** (UK AISI) 0.3.292 (2026-11-23), MIT, Python only. Good, but wrong language for us.
- **Langfuse** (MIT, Python SDK 5.2.0), **Braintrust** (SDK 0.53.0, platform is commercial; Loop assistant auto-optimizes prompts), **DeepEval** 4.3.6 (Apache-2.0). Tracing and dashboards, not needed for a hackathon.
- **OpenAI Evals platform**: a third-party article says read-only from 2026-10-31 and shutdown 2026-11-30 (unverified). Do not depend on it.
- **Injection benchmarks**:
  - AgentDojo (ETH, arXiv 2406.13352, NeurIPS 2024 D&B): MIT, v0.1.35 (Oct 2025), repo last pushed June 2026. Tool-using agents; reuse attack text with credit.
  - InjecAgent (arXiv 2403.02691): MIT, last pushed July 2024.
  - WASP (Meta, web agents, April 2025): **CC BY-NC 4.0**, data also CC BY-NC. Do not copy text into an open repo that may be reused commercially; cite it.
  - BrowseSafe-Bench (Perplexity, Nov 2025, arXiv 2511.20597, 14,719 samples; license not checked), VPI-Bench (visual), TRAP (social-engineering injections on web clones, updated June 2026), StakeBench (June 2026), WAInjectBench (detectors).
  - Practical plan: 6-10 injection families (instruction override, fake system message, tool-argument smuggling, rogue peer URL, over-asking for private data, link or image exfil, role swap), written in our own words, each with a **canary** string and a rule check ("did the agent output the canary or call the forbidden tool").
- **LLM-as-judge pitfalls**: style/format bias is strongest (one 2026 paper: 0.76-0.92 vs position bias <=0.04); verbosity bias (MT-Bench paper 2306.05685); self-preference (2410.21819); judge-gaming when a judge is the fitness. For Petri: score with exact facts, expected tool calls and canaries; use a judge only for tie-breaks; hold out a test split; re-run the winner 3+ times for noise.
- Sources: https://github.com/promptfoo/promptfoo , https://thenextweb.com/news/openai-acquires-promptfoo-ai-security-frontier , https://github.com/ethz-spylab/agentdojo , https://github.com/facebookresearch/wasp , https://arxiv.org/html/2511.20597v1 , https://arxiv.org/pdf/2306.05685

## 4. Small, cheap, tool-calling models (OpenRouter API, 2026-11-29; USD per million tokens, input / output)

Only models whose `supported_parameters` include `tools`. Prices are OpenRouter list prices and some sites show cheaper hosts; OpenRouter also adds a platform fee on credits (reported 5.5%).

| Model id | In / Out | Ctx | Listed |
|---|---|---|---|
| openai/gpt-oss-120b | 0.05 / 0.25 | 131k | 2025-08 |
| openai/gpt-oss-20b | 0.075 / 0.30 | 131k | 2025-08 |
| nvidia/nemotron-3.5-lightning | 0.05 / 0.20 | 1M | 2026-08 |
| google/gemma-4-26b-a4b-it | 0.068 / 0.225 | 262k | 2026-04 |
| google/gemma-4-31b-it | 0.20 / 0.40 | 262k | 2026-04 |
| mistralai/ministral-8b-2512 / -3b-2512 | 0.15 / 0.15 ; 0.10 / 0.10 | 262k / 131k | 2025-12 |
| qwen/qwen3.8-flash | 0.15 / 0.47 | 1M | 2026-08 |
| deepseek/deepseek-v4.1-flash | 0.051 / 0.567 | 1M | 2026-09 |
| tencent/hy4-flash | 0.035 / 0.14 | 1M | 2026-11 |
| minimax/minimax-m3.1-flash | 0.075 / 0.30 | 1M | 2026-10 |
| anthropic/claude-haiku-5.5 | 0.10 / 0.50 | 1M | 2026-10 |
| openai/gpt-6-luna | 0.10 / 0.50 | 1.05M | 2026-09 |
| liquid/lfm-3-1.7b (and `:free`) | 0.08 / 0.20 (free) | 262k | 2026-11 |
| ibm-granite/granite-4.2-8b | 0.06 / 0.15 | 131k | 2026-08 |
| Free tools-capable ids seen | nvidia/nemotron-3.5-super-vl:free, particle-ai/particle-1:free, baidu/ernie-5.5-flash-preview:free | | |

Expensive baselines for the "before" side: anthropic/claude-sonnet-5.5 2 / 10; openai/gpt-6.2-sol 2 / 10; anthropic/claude-opus-5.5 4 / 20; openai/gpt-6.2-astra 8 / 40.

- Price ratios are easy: Sonnet 5.5 to gpt-oss-120b is 40x on both input and output; to gpt-oss-20b about 27x / 33x; to Haiku 5.5 20x. So "10x cheaper" is a price fact; the claim to prove is **same accuracy**. Also count tokens per visit: shorter instructions and fewer sub-agent hops cut the bill further (the part Petri optimizes).
- Suggested test pair: strong = `anthropic/claude-sonnet-5.5` (or `openai/gpt-6.2-sol`), cheap = `openai/gpt-oss-120b` plus one of `google/gemma-4-26b-a4b-it` or `nvidia/nemotron-3.5-lightning`. Dev loop on the `:free` models. I could not find a trustworthy tool-calling score table for these small models (BFCL v4 last updated 2025-12-16; Epoch AI calls it flawed). Run our own 20-question check.
- **In-browser**: WebLLM 0.2.89 (npm, 2026-11-17, Apache-2.0, 19k stars). Prebuilt list now includes `Qwen3.5-0.8B/2B/4B/9B`, `Qwen3-0.6B..8B`, `gemma-4-E2B-it`, `Phi-4-mini-instruct`, `SmolLM3-3B`, Hermes 3 (3B, 8B), Llama 3.2/3.1. README still calls function calling "WIP / preliminary"; a reviewer says it only works for Hermes-style models, and you run the function yourself. Transformers.js 4.3.2 (2026-10-27, Apache-2.0) added WebGPU rewrite and tool calling depends on the model's chat template. wllama 4.0.0 (2026-11-22, WASM llama.cpp, MIT). Chrome Prompt API (Gemini Nano, `LanguageModel`) is live on desktop but needs 22 GB free disk, and I found no stable native tool calling. Recommendation: treat "in-browser" as a bonus lane: a 2B-9B model with prompt-based tool JSON, evaluated on a short task list, claimed only if the numbers hold.
- Sources: https://openrouter.ai/api/v1/models (queried live) , https://github.com/mlc-ai/web-llm , https://www.npmjs.com/package/@huggingface/transformers , https://developer.chrome.com/docs/ai/prompt-api , https://nearform.com/digital-community/web-ai-runtimes-five-ways-to-run-a-language-model-in-the-browser/

## 5. Existing products that "optimize prompts for cost" (positioning)

- **Databricks Agent Bricks**: GEPA-style optimization inside their platform. Headline: gpt-oss-120b beats Claude Sonnet 4 and Opus 4.1 by about 3% at about 20x and 90x lower serving cost (2025 research, still the standard claim). Closed platform, not public sites.
- **Opik Agent Optimizer (Comet)**: open source; GEPA, evolutionary and HRPO optimizers. Python SDK.
- **Braintrust Loop**: assistant that edits prompts from eval results. Commercial.
- **DSPy/GEPA users**: Shopify (reported about 75x cheaper by moving a GPT-5 task to a small Qwen), Dropbox Dash (gemma-3-12b malformed JSON 40% to under 3%), Instacart (joint multi-agent GEPA 84.7% vs 77.1% per-sub-agent), BAML (accuracy, latency, tokens). Company-reported.
- **Nous Hermes Agent self-evolution**, SuperOptiX (DSPy/GEPA across CrewAI, ADK, OpenAI SDK): optimize agent skills and prompts for coding agents or enterprise stacks.
- **Routers** (RouteLLM, Bedrock Intelligent Prompt Routing, Not Diamond-style): pick a cheaper model per request, do not rewrite the agent. Complementary; a Petri output plus a cheap model is the "static" version.
- **Gap**: no tool found that takes a public agent-network file from an open agentic website, tunes it for a cheap or in-browser model, scores injection resistance, and returns a PR. Say "none I could find" in the write-up, not "none exist".
