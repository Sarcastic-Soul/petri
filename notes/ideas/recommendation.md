# Brainstorm result (2026-11-29)

Process: 5 idea agents (user pain, judging fit, technical novelty, demo spectacle, network effects) gave 15 ideas, which were clustered into 4 finalists (`candidates.md`). One skeptic agent per finalist checked it against the runtime source.

## Scores (1-10, higher is better; risk: higher = safer)

| Idea | Judge/track fit | Feasibility | Demo power | Risk | Originality | Total /50 |
|---|---:|---:|---:|---:|---:|---:|
| A. Petri, reframed: evolve a site's agent network to run cheaply and resist injection | 9 | 6 | 7 | 5 | 9 | 36 |
| B. Doorway: benefits screening, rules as data, run on your device | 7 | 8 | 8 | 7 | 6 | 36 |
| C. Tell Us Once: after a death, each organization gets only the facts it needs | 6 | 6 | 7 | 6 | 5 | 30 |
| D. Chainprint: supplier carbon totals plus a greenwash check | 6 | 7 | 5 | 6 | 5 | 29 |
| Lockdown (stolen phone) | killed: partner writes need one popup and click each, the user cannot log in with no phone, and the LLM is not needed |

A and B tie on points. A wins on the two criteria judges break ties with (Technological Implementation first, then Design) and on originality. B is safer.

## Skeptic findings that changed the ideas

- Petri: "make agents better" is vague and the audience is other hackathon teams. Reframe to cost: the same accuracy on a cheap or in-browser model, with better injection resistance ("cost per visitor fell 9x"). Score only with real checks (facts matched to the site's pages, expected tool calls, refusals, injection canaries), with a held-out split. Mutate instruction text only. A full search costs about $6-10, so the video shows a recorded run. The runtime `Engine` loads networks from a URL, so variants need serving or an engine patch (hidden work; test first).
- Doorway: "your data never leaves" is false in the stock runtime (request text goes to the visitor's cloud LLM; partner bridge code runs on the partner's origin and can send arguments home). It becomes true only if rules are published as pure JSON data (no code), fetched with a plain GET, and evaluated by our own code, with the profile held locally. Drop clinical trials (free-text criteria need an LLM, and health data is more sensitive). Strongest moment: turn off the network and it still computes, plus a receipt of which fields each program read. Weakness: crowded privacy theme (Plainly, Overlap, Recalled?), and if the rules are plain JSON the agent network does little, so it may score lower on "how effectively it uses the spec".
- Chainprint: the privacy claim is theatre (public bridge files, public EPD data). EC3 needs a key, and Ökobaudat and Ember refuse browser calls, so the data has to be a cited static snapshot. Close to OpenRFQ; needs the greenwash check to have a story.
- Tell Us Once: 4 institutions max per message, a popup per write. 25-35% top-3 odds by its skeptic's estimate.

## Recommendation

1. Best winning idea: **Petri (reframed)**. It is the only finalist that hits two judges' own research (evolutionary computation: Miikkulainen, Hodjat), uses the core spec idea (networks are public data, not code), has no competitor doing it, and is itself the community tool. Make the impact concrete by running it on real public sites from `existing_sites.md` and offering each owner the evolved network as a PR: real adoption you can show.
2. Riskier moonshot: Petri plus **adversarial co-evolution**. Attacker prompts (injection, rogue peer, over-asking) evolve against the site's network, and the fitness chart shows accuracy vs cost vs attack success. Beyond DSPy/GEPA. Add after the core loop works.
3. Safest alternative: **Doorway** (benefits only, rules as pure JSON, airplane-mode proof, rule-pack kit as the shared tool).

## First 3 steps

1. Kill test (about 3-4 days): a headless eval harness that loads a network variant, runs the runtime `Engine` on N questions, and records tokens, cost and tool calls. Use the repo's `guesthouse_agentified` example. If variants cannot be served or run reliably, switch to Doorway.
2. Gold check set and baselines: hand-write checks for 2-3 public read-only sites (for example Deadline Desk, Recalled?, Shutdown Clerk). Measure their accuracy and cost on a big model vs a cheap model. This shows whether the "9x cheaper at the same accuracy" headline is reachable. Budget about $20-30 of model calls (the Otari $2 is not enough; OpenRouter is the other option).
3. Ask those site owners (repo Discussions or Slack) whether they agree to Petri tuning their networks and would take a PR. Their yes is the Potential Impact story.
