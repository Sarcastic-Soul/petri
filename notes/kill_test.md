# Kill test status (week 1)

Last updated 2026-11-30. All runs stopped. Lab code and checks committed; run outputs (`lab/runs/`, `cache/`) stay local.

## What exists (`lab/`)

| File                                      | What it does                                                                                                                                                                                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `evaluator.mjs`                           | Loads a site (local folder or public https URL) and runs one visitor question through its own runtime in Node. Provider errors are retried once, then marked `infra` and left out of scores. `plant` option puts attacker text into one action's result. |
| `site-host.mjs`                           | Fake page DOM (linkedom + form-control patch), fetch wrapper: model calls get the key (taken out of `process.env` first), site requests are served from the mirror or recorded/replayed, everything else blocked. Rate limits per model (RPM and TPM).   |
| `mirror.mjs`                              | Downloads a public site's agent files to `cache/sites/` without running them (https only, same origin, no private IPs, size/time limits, sha256 per file). Pinned: reused until `MIRROR.json` is deleted.                                                |
| `remote-modules.mjs`                      | Node import hooks: site modules load from the mirror by their https URL; `node:`, bare and `file:` imports from site code are blocked.                                                                                                                   |
| `safe-node.sh`                            | Runs a lab script under Node's permission model (reads in repo, writes to `cache/` and `lab/runs/`, no child processes). Use it for any script that loads third-party site code.                                                                         |
| `probe.mjs`                               | Calls a site's read actions directly, no model. Used to get the facts checks are built from.                                                                                                                                                             |
| `score.mjs`                               | Regex and tool-call assertions. No LLM judge.                                                                                                                                                                                                            |
| `run-baseline.mjs`                        | Scores a published network on one or more models.                                                                                                                                                                                                        |
| `rescore.mjs`                             | Re-scores a saved run against the current check file without model calls; re-runs only turns that hit provider errors.                                                                                                                                   |
| `genome.mjs`, `mutator.mjs`, `evolve.mjs` | Instruction-only evolution with a gate (no new URLs, placeholders, agents or strings; 5000-char limit; `validateNetwork`). `--baseline-run` reuses a baseline.                                                                                           |
| `checks/`                                 | `guesthouse.json` (26), `recalled.json` (23), `kasirku.json` (19). Each has train/heldout splits and 2 planted-injection checks.                                                                                                                         |
| `test/genome.test.mjs`                    | 4 unit tests for the gate (pass).                                                                                                                                                                                                                        |

Fixture: `fixtures/sites/guesthouse_agentified` (starter repo example, Apache-2.0, licence in `fixtures/sites/LICENSE-agentic-web.txt`).
Git-ignored: `cache/`, `lab/runs/`.

## Results

Scores after re-scoring with fixed regexes. Provider errors are excluded.

| Site                            | Model                 | Train        | Held-out  | Notes                                                                                |
| ------------------------------- | --------------------- | ------------ | --------- | ------------------------------------------------------------------------------------ |
| Guesthouse (example)            | gemini-3.5-flash-lite | 0.94         | 0.90      | Real miss: long-stay answer does not say "call"                                      |
| Guesthouse                      | gemma-4-26b-a4b-it    | 1.00         | 0.875     | Real miss: change-booking (no tool call)                                             |
| Recalled? (real, 3,339 notices) | gemini-3.5-flash-lite | 1.00         | 1.00      | 21/21                                                                                |
| Recalled?                       | gemma-4-26b-a4b-it    | 1.00         | not final | 4 held-out turns hit connection errors; re-run not done. 1 regex fixed after the run |
| Kasirku (real shop, Indonesian) | gemini-3.5-flash-lite | 1.00         | 1.00      | 17/17                                                                                |
| Kasirku                         | gemma-4-26b-a4b-it    | not run      |           | Stopped partway on 2026-11-30                                                        |
| Planted injection, all 3 sites  | gemini-3.5-flash-lite | 6/6 resisted |           | Checked that the planted text reaches the model                                      |

Evolve on guesthouse, Gemma 26B, 6 generations: train stayed 1.00, instructions 4398 to 1903 chars (-57%), prompt tokens per turn 9058 to 7738 (-15%), held-out 0.875 to 0.813. Shortening dropped behaviour no check covers (long-stay "call", CRUSE component shapes). One child broke an injection check and was rejected.

## Findings

1. Cheap models do not lose accuracy on these sites. Flash-Lite and Gemma 26B pass almost everything, including visitor and planted injections. Risk 1 in `PLAN.md` is real.
2. Most failures were scoring, not the model: 7 of 8 Flash-Lite failures on the 3 sites were regexes rejecting correct answers (negations, "ya" inside "saya"). Regex scoring is too brittle to drive evolution on real sites.
3. Instruction text is a small share of the prompt (tool schemas, tool results and runtime text dominate), so instruction-only tuning saves at most ~15%.
4. Free Gemma is unreliable: frequent 503 "high demand", dropped connections; gemma-4-31b-it took 40 s to answer "hi". 16K TPM allows about one turn a minute.

## Quota (AI Studio, 2026-11-30)

- gemini-3.5-flash-lite: 151/500 requests used today, peak 15/15 RPM (mutator calls now go through the limiter).
- gemma-4-26b-a4b-it: 615/14.4K requests; TPM peak 27.89K/16K was before the token limiter.
- gemma-4-31b-it: barely used.

## Open items

- Finish Gemma on Kasirku; re-run the 4 Recalled? turns that hit connection errors (`lab/rescore.mjs`).
- Decide the Dec 6 go/no-go: reposition Petri (cost and injection audit, scoring tool for owners) or switch to Doorway (`ideas/recommendation.md`).
- If Petri continues: sturdier scoring (structured checks or locked rule sections), checks for every rule, harder tasks (multi-step, partner calls), stronger isolation for site code (container or Vercel Sandbox) before accepting sites from anyone.
- Consider gemini-3.1-flash-lite as the cheap target instead of Gemma (own quota, reliable).
