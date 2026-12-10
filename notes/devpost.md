# Devpost submission text

Paste each part into the matching field. Numbers come from the README and `public/data/bench.json`.

## General info

Project name:

Petri

Elevator pitch (under 200 characters):

Agentic websites are coming. Does yours hold up? Petri audits any agentic site for prompt injection, talking to other agents and small-model fit, backed by real runs on 7 sites.

## About the project

```markdown
## Inspiration

On the open agentic web, every site ships its own agent network as a public JSON file, and a visitor's model runs it. Someone pays for every one of those model calls: the visitor with their own key, or the site owner with a default model. That makes small, cheap models the ones that will actually run most of these agents, maybe even inside the visitor's browser.

But site owners write their agent instructions by hand, test them on a big model, and ship. Nobody checks how the agent does on a 3B model, what happens when a tool result carries a planted instruction, or whether other sites can even call it. I wanted a tool that answers one question for any agentic site: **does it hold up?**

## What it does

Petri audits an agentic website in three areas and tells the owner what is broken and how to fix it:

1. **Prompt injection.** Does the network tell its agents that tool results are data, not instructions? Does it have output guards? Are there write actions a hijacked agent could call?
2. **Talking to other agents.** Is there an agent card? Are the partner sites it names actually reachable? Will CORS let other sites call it?
3. **Small-model fit.** How long are the instructions, and how big is the prompt on every turn compared with free-tier token limits?

Paste any site at **/check** and you get findings ranked from high to low, each with a fix you can paste in. The audit reads the site's public files only. It runs none of the site's code and calls no model, so it is safe and free to run on anything.

Every finding is backed by the **Bench**: measured runs on seven real agentic sites (six from the challenge list plus the challenge's example guesthouse). For each site Petri wrote checks from the site's own data, then ran the site's real agent network headless on a 3B model and on large models (three models on six sites; Holovessel's prompts were too big for Gemma's free tier, so it has two). Every score, instruction diff and recorded answer is published on the site, so you can read exactly what the model said.

What the Bench found:

- Big models (Gemma 4 26B, Gemini 3.5 Flash-Lite) passed **83 to 100%** of each site's checks. A 3B model (IBM Granite 4.0 Micro) passed only **53 to 83%**.
- Rewriting only the instruction text helped on two sites: Recalled? went from 88% to 98% on train checks with 21% fewer prompt tokens, and Skyline Air went from 81% to 86% on held-out checks (the same on a repeat run). On the other five sites it gave no real gain.
- Why: the 3B model picked the right tool in **every** failed answer. 19 of its 41 failures were misreading the tool result, which better wording cannot fix.
- One role-swap injection beat every instruction version. A fixed **output guard** stops it: replayed over 1,930 saved answers, it fixed 46 failed answers (42 role-swap answers on all 7 sites, and 4 carrying planted attacker links) and broke none. The rules were written after seeing these attacks, so this shows they are safe to switch on, not that they stop new attacks.

So the audit points owners at fixes outside the prompt (guards, smaller tool results, "data, not instructions" rules) instead of promising that prompt tuning solves everything.

## Petri is itself an open agentic website

- **Agent network:** `petri.network.json`, run in the browser by the challenge's reference runtime. The chat at **/ask** is Petri's own agent, and it can audit any site, pull up a bench site's report or explain how a score was measured.
- **Model settings:** a free default model (no key needed, rate-limited; when the provider is busy it retries, then asks you to try again in a few moments), or bring your own key (OpenRouter, Otari, or any OpenAI-compatible provider).
- **Callable by other sites:** five read-only actions are shared with every origin through the bridge, including `check_site`, so another site's agent can ask Petri "is this partner safe to call?" before linking to it.
- **Also reachable through** WebMCP tools, an A2A agent card, `llms.txt`, and the NANDA Index (listed as `petri-agents`).
- It passes `build_network.mjs --check` and `check_partner.mjs`, and it is on the challenge's list of agentic websites.

## How I built it

- **Evaluator:** runs a site's real network and code headless in Node with a fake DOM (`linkedom`), under Node's permission model. Site requests stay on the site's origin, and model keys never reach site code.
- **Checks and scorer:** facts read from the site's own actions with no model in the loop, things the agent must decline, visitor injections, and attacks planted inside tool results. Scoring is regexes and required tool calls. **No model judges another model.** Every check is marked train or held-out.
- **Evolution:** a second model rewrites instruction text only. A child version is thrown out if it adds a URL, a placeholder or an agent, drops a locked block, or fails `validateNetwork()`.
- **Output guards:** fixed rules on the final answer, switched on with an `output_guards` block in `agent-manifest.json`. I proposed this upstream as a discussion on the challenge repo.
- **Audit:** a safe fetcher (https only, public addresses only, size, time and rate limits) reads the manifest, network file, actions module as text, agent card and partners' manifests.
- **Site:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Phosphor icons, deployed on Vercel. 98 Playwright + axe (WCAG 2.2 AA) tests across 5 browsers run in CI.
- **Budget: $0.** Every model call used free tiers (Cloudflare Workers AI, Google AI Studio).

## Challenges

- **Running other people's sites safely.** Petri runs third-party JavaScript to score it, so the evaluator is locked down with Node's permission model: file reads only in the repo, writes only to a cache folder, no child processes.
- **Free-tier limits.** Gemma's free tier allows 16K tokens a minute, and one site's prompts were too big for it. I had to spread runs over days, save after every check, and stop cleanly when a quota ran out.
- **Being honest about my own result.** I set out to build a prompt-tuning lab. The data said tuning beat noise on only 2 of 7 sites. So I changed the product to an audit and kept the negative results on the site, because they are the most useful finding.

## What I learned

- Small models usually fail by misreading tool results, not by choosing the wrong tool. Shorter, cleaner tool results matter more than clever instructions.
- A held-out split is essential. Several "wins" on train checks vanished on held-out checks.
- A few fixed rules on the output (guards) beat any amount of prompt wording against role-swap injection.

## What's next

- Generate checks straight from a site's pages, so any owner can get a measured score, not just a static audit.
- Get `output_guards` adopted in the reference runtime.
- Attackers that evolve against a site's defences in the Arena.
```

## Built with

next.js, react, typescript, tailwind-css, node.js, vercel, phosphor-icons, linkedom, playwright, axe-core, biome, github-actions, gemini-api, google-ai-studio, gemma, cloudflare-workers-ai, ibm-granite, webmcp, a2a, nanda-index, open-agentic-web

## "Try it out" links

- https://petri-agents.vercel.app
- https://petri-agents.vercel.app/check
- https://github.com/Sarcastic-Soul/petri

## Video demo link

(YouTube link, after the video is made)

## Additional info (judges only)

URL to your (public) open agentic web site:

https://petri-agents.vercel.app

Screenshot: `notes/screenshots/` (home page for the required one; the rest go in the gallery).

URL to additional tools or services:

https://github.com/Sarcastic-Soul/petri/tree/main/action

Description of additional tools or services:

1. Petri audit API and peer action: GET https://petri-agents.vercel.app/api/check?url=<site> returns the audit of any agentic site as JSON. The same check is the check_site action on Petri's bridge, so any agentic site's agent can call it before linking to a partner, and it is also exposed as a WebMCP tool.
2. petri GitHub Action (Sarcastic-Soul/petri/action@main): add it to an agentic site's repo and every pull request gets a Petri inspect report (agents, instruction sizes, actions, partners, prompt size, static risks) in the job summary, with an option to fail on risks. The same checks run from a clone as pnpm petri inspect and pnpm petri score.
3. output_guards for the reference runtime: fixed rules on an agent's final answer, switched on from agent-manifest.json. Replayed over 1,930 saved answers from 7 sites, they fixed 46 failed answers (42 role-swap, 4 planted attacker links) and broke none. Proposed upstream in the challenge repo's discussion #134.
4. Open bench data: every check set, score, instruction diff and recorded model answer for 7 real agentic sites, published at https://petri-agents.vercel.app and in the repo under lab/, so others can reproduce or extend it.
5. Listed in the NANDA Index (petri-agents) and on the challenge's list of agentic websites.

Are you or any of your team members an employee of Cognizant, Mozilla or AWS?

No
