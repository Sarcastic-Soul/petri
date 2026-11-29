# Open Agentic Web Challenge (Cognizant)

- Hackathon page: https://cognizant-agenticweb.devpost.com/
- Rules: https://cognizant-agenticweb.devpost.com/rules (see `rules.md`)
- Resources and FAQ: https://cognizant-agenticweb.devpost.com/resources (see `resources.md`)
- Updates: https://cognizant-agenticweb.devpost.com/updates (not saved yet)
- Starter repo (must read): https://github.com/cognizant-ai-labs/agentic-web
- Spec: `spec.md` (copy of `docs/worldwide_agentic_web_mvp_spec.md` from the repo)
- Build notes: `build_notes.md` (what to build, frameworks, backend)
- Fetched: 2026-11-25
- Sponsor and administrator: Cognizant Technology Solutions Corporation
- Partners: Cognizant AI Lab, Mozilla, NANDA (MIT Media Lab), AWS, UT Austin School of Computing, AI Commons
- Judges (from a web search summary, not checked on the page): Babak Hodjat (Cognizant Chief AI Officer), Ramesh Raskar (MIT), Risto Miikkulainen (UT Austin)
- Total prizes: $10,000 cash + $3,000 Otari credits ($13,000 is the figure used in press releases)
- Winners will also be announced at the World Economic Forum in Davos, January 2027 (press release)

Note: the Devpost site sits behind Cloudflare and blocks automated fetches. The rules and resources here were pasted in by hand.

## Dates (Pacific Time)

| Period | Begins | Ends |
| --- | --- | --- |
| Submissions | Wed Nov 11, 2026, 8:00 pm PT | Mon Jan 11, 2027, 8:00 am PT (9:30 pm IST) |
| Judging | Mon Jan 11, 2027, 10:00 am PT | Mon Jan 18, 2027, 5:00 pm PT |
| Winners announced | On or around Tue Jan 19, 2027, 8:00 am PT | |

The project must stay online and free to use until judging ends (Jan 18, 2027).

## Prizes

| Prize | Cash | Otari credits | Qty | Who can win |
| --- | --- | --- | --- | --- |
| First | $5,000 | $1,500 | 1 | All eligible submissions (not employees) |
| Second | $3,000 | $750 | 1 | All eligible submissions (not employees) |
| Third | $2,000 | $500 | 1 | All eligible submissions (not employees) |
| Employee Prize | none | $250 | 1 | Employee Entrants only |

All four also get swag and social promotion.

- 4 winners in total. 3 cash prizes are open to the public; the 4th is only for employees.
- A submission can win at most one prize. Multiple submissions are allowed if each one is substantially different.
- Devpost pays winners after collecting tax forms (W-8BEN for non-US residents). Forms are due within 10 business days; payment within 60 days of receiving them.

## Who can enter

- Individuals at or above the age of majority where they live, teams of them, and organizations.
- Not open to residents of Brazil, Quebec, Russia, Crimea, Cuba, Iran, North Korea, or other places under full OFAC sanctions. India is fine.
- Employees of Cognizant, Mozilla, MIT NANDA, AWS, UT Austin, AI Commons and their affiliates ("Employee Entrants") can only win the Employee Prize.
- A team or organization with even one employee in it is treated as an Employee Entrant, so it can only win the Employee Prize.
- Employee Entrants cannot submit work done as part of their job or using sponsor/partner resources that others don't have.
- Projects that got funding, a contract or a commercial license from the sponsor are not allowed.

## What to submit

1. URL of the public open agentic website. It must contain:
   - a public `.json` file that describes the agent network and its capabilities
   - a `runtime` file that runs the agent network in the browser
   - an interface where users or agents talk to the agent network
   - optional: an interface where users set their own LLM and API key
   - the agent network should interact with the website, and optionally with other agentic websites, and/or be callable by other agentic websites
2. Text description of features and functionality.
3. Demo video: under 2 minutes, public on YouTube, shows the project running in a browser, includes you explaining it, no copyrighted music or third-party trademarks without permission.
4. One or more screenshots of the website.
5. Optional: links to extra tools or services you built and shared with the community (counts under Potential Impact).

Other requirements:
- Must follow the spec as of the start of the submission period (`spec.md`).
- New project, or an existing one significantly updated after Nov 11, 2026 (explain what changed).
- Project must be open source. Any LLM or API can be used.
- English, or provide English translations.

## Judging

Stage 1 (pass/fail): is it a conforming open agentic website as described in the submission requirements? Fail here and it is not scored.

Stage 2: four equally weighted criteria.

| Criterion | What judges look at |
| --- | --- |
| Technological Implementation | How well it is built and how well it uses the open agentic web spec |
| Design | A complete, coherent product experience, not just a technical proof of concept |
| Potential Impact | A specific, credible real problem for a real audience, and the demo shows it is solved. Bonus for tools or services shared with the community |
| Quality of the Idea | Creative, non-obvious use of an open agentic website; real understanding of the problem space |

Ties are broken by the first criterion in the list, then the next, and so on. Judges may judge only from the video, text and images without testing the site, so the video matters a lot.

## Support

- General questions: Discussions tab on the Devpost page
- Technical: https://github.com/cognizant-ai-labs/agentic-web/issues and https://github.com/cognizant-ai-labs/agentic-web/discussions
- Slack: https://join.slack.com/t/openagenticwe-llj6028/shared_invite/zt-4gfqlwz2t-FTCfpZ8zWlbPGCLxDZ9rIQ
- Otari help: Mozilla OSAI Discord https://discord.gg/AzMfpN3VNS, pick the `agentic-hackathon` role, ask in `#otari-ai`
- Office hours / launch livestream: TBC
- Devpost support: support@devpost.com

## Updates (checked 2026-11-29)

The Devpost updates page still blocks automated fetches (403), so these come from the starter repo.

- Spec: no change since Nov 19. Stage 1 accepts either 0.2 or 0.3, which are the same apart from link and typo fixes (discussion #54, answered by ofrancon on Nov 20).
- Extra metadata is allowed in `/.well-known/` files or as extra fields in `agent-manifest.json`. A validator should not reject unknown fields.
- Official validation script: still not published. Promised before the deadline. Until then use `validateNetwork()` in `skills/agentify-website/runtime/kernel.js`, `build_network.mjs --check` and `check_partner.mjs`.
- Default inference: a site may use its own paid LLM by default with no visitor key. Quick way: set `llm_router.mock: true` in the runtime and forward the calls to a real model. Add cost limits.
- Repo changes Nov 25-27: Trusted Types fixes in bridge and site code, form filling inside the parsed page, shared writes can no longer list `"*"` (use `EVERY_SITE` only on reads the owner confirmed), old pizza example removed (Quickstart now built with the skill), SECURITY.md added.
- `docs/agentic_websites.md` now lists about 29 sites (recent: OpenRFQ Procurement Desk, Bounty Desk, RungLab Trust Peer, Holovessel, BEZEN Reader, Trip Relay, Rayo, Deadline Desk).
- Open bugs (Nov 28): `build_network.mjs` and runtime disagree on `requests_get` tools; cycle check misses networks served from a subpath; Agents panel merges partner networks on the same host.
- New discussions: #117 supplier kit for a procurement desk, #62 sealed-bid negotiation between sites, #97 Holovessel site map.
- Otari: the free-credit code for the first 100 registrants no longer works (user tried, 2026-11-29). Account has $2.00. Plan on OpenRouter or paid credits.
- Hosting: Vercel (can set the CORS and CSP headers the agent files need; GitHub Pages cannot).
