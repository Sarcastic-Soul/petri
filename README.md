# Petri

Agentic websites are coming: each site with its own agent, called by visitors' models and by other sites' agents. Petri audits one and reports what is broken and how to fix it, in three areas: prompt injection, talking to other agents, and fit for a visitor's small model. Paste a site at https://petri-agents.vercel.app/check (or `GET /api/check?url=`). The findings are backed by measured runs on seven real sites, published with every score and answer. Built for the Open Agentic Web Challenge.

- Live: https://petri-agents.vercel.app
- Demo video (2 min): https://youtu.be/ulN9oWpeCMU
- Devpost: https://devpost.com/software/petri-teucp6

## What it found

On seven agentic sites (six real public sites from the challenge list and the challenge's example guesthouse), large models (Gemma 4 26B, Gemini 3.5 Flash-Lite) passed 83 to 100% of each site's own checks. IBM Granite 4.0 Micro (3B) passed 53 to 83%. Tuning only the instruction text raised Recalled? from 88% to 98% on train checks with 21% fewer prompt tokens (held-out flat), and Skyline Air from 81% to 86% on held-out checks (79% to 92% on train; the same on a repeat run). The other five sites showed no real gain: most of their failures are the model misreading its tool results. One role-swap injection beat every instruction version; a fixed output guard stops it (over 1,930 saved answers it fixed 46 failed answers, 42 role-swap and 4 planted attacker links, and broke none; the rules were written after seeing those attacks). The 3B model picked the right tool in every failed answer; 19 of its 41 failures were misreading the tool result, which wording alone does not fix. That is why the audit points at fixes outside the prompt. Details and every recorded answer are on the site.

## How it works

- **Checks** (`lab/checks/*.json`): facts read from the site's own actions with no model in the loop, things it must decline, visitor injections, and attacks planted inside tool results. Each has a train or held-out split.
- **Evaluator** (`lab/evaluator.mjs`, `lab/site-host.mjs`): runs the site's real network and code headless in Node with a fake DOM, under Node's permission model. Site requests stay on the site's origin; model keys never reach site code.
- **Scorer** (`lab/score.mjs`): regexes and required tool calls. No model judges.
- **Evolution** (`lab/evolve.mjs`, `lab/mutator.mjs`, `lab/genome.mjs`): a second model rewrites instruction text only. A child is rejected if it adds a URL, placeholder, agent or string, drops a locked block, or fails `validateNetwork()`.
- **Guards** (`public/runtime/output-guards.js`): fixed rules on the final answer, turned on with an `output_guards` block in `agent-manifest.json`.
- **Audit** (`src/lib/check/analyze.mjs`, `src/lib/check/safe-get.ts`, `/check`, `/api/check`): reads a site's manifest, network file, actions module (as text), agent card and partners' manifests. Runs none of the site's code and calls no model. https only, public addresses only, size, time and rate limits.
- **Site** (`src/`): reads only `public/data/bench.json`, which `node lab/export.mjs` builds from the curated runs in `lab/recorded/`.

Petri is itself an open agentic website: `public/agent-manifest.json`, `public/petri.network.json` (from `public/petri.hocon`), five read actions shared with every site (including `check_site`, a live static check of any agentic site) through `public/bridge/`, a WebMCP registration (`public/webmcp.js`) and an A2A card (`public/.well-known/agent-card.json`). Other sites can call it at `https://petri-agents.vercel.app/petri`.

## The `petri` CLI

```sh
pnpm petri inspect https://chen931222.github.io/recalled/       # no key, no model
pnpm petri score https://chen931222.github.io/recalled/ \
  --checks lab/checks/recalled.json --model @cf/ibm-granite/granite-4.0-h-micro
```

As a GitHub Action in another site's repo:

```yaml
- uses: Sarcastic-Soul/petri/action@main
  with:
    url: https://your-site.example/
    fail-on-risk: "false"
```

`inspect` lists a site's agents, instruction sizes, actions, partners, a prompt-size estimate and static risks (no data-not-instructions rule, long instructions, write actions, no output guards). `score` runs the site's own network against a checks file. Site code runs under Node's permission model (`lab/safe-node.sh`).

## Run it

```sh
pnpm install
pnpm dev                 # the site
pnpm test:lab            # lab unit tests
pnpm lint && pnpm build

# score a site (needs keys in .env.local: GEMINI_API_KEY and/or CLOUDFLARE_*)
lab/safe-node.sh --env-file=.env.local lab/run-baseline.mjs \
  --checks lab/checks/recalled.json --models @cf/ibm-granite/granite-4.0-h-micro
lab/safe-node.sh --env-file=.env.local lab/evolve.mjs \
  --checks lab/checks/recalled.json --target @cf/ibm-granite/granite-4.0-h-micro

# rebuild Petri's own network and check it
node scripts/agentify/scripts/build_network.mjs public/petri.hocon \
  --manifest public/agent-manifest.json --runtime public/runtime --check
```

All model calls in the recorded runs used free tiers (Cloudflare Workers AI, Google AI Studio).

## Credits

The browser runtime in `public/runtime/` and the scripts in `scripts/agentify/` come from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) (Apache-2.0), itself based on nsdeploy. Petri's edits to the runtime are listed in `public/runtime/README.md`. `fixtures/sites/guesthouse_agentified` is that repo's example site.

## License

MIT for Petri's own code. Third-party parts keep their licences.
