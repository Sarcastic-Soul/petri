# Idea candidates (brainstorm 2026-11-29)

Five idea agents (lenses: user pain, judging fit, technical novelty, demo spectacle, network effects) proposed 15 ideas. After clustering and removing weak ones, 4 candidates remain.

Dropped: drug-shortage finders (agents not essential, stock data fake), Permit Relay (manual scraping, few reasons for others to call it), Erasure Run (thin adoption story), Neighbor Mesh (WhatsApp group answers it), Mirror (accessibility overlay doubts), Open Fuel (infra only; may become a feature of the winner).

## A. Petri / Gene Pool: evolve a site's agent network (2 of 5 agents picked it)

Point it at any agentic site's network URL. It generates test questions from the site, scores the current network, then breeds variants (instruction edits, add/prune sub-agents, rewire tools, crossover with agents from other sites by URL), scoring each with deterministic grounded checks plus a held-out split, multi-objective (accuracy, cost, injection resistance). Shows a fitness curve, lineage tree, Pareto front, and a diff; exports the winning network JSON with signed lineage. Petri is itself callable: another site's agent can ask "improve me". Shared tool: an `evals` field proposal for `agent-manifest.json`.
Judge fit: Risto Miikkulainen (evolutionary computation), Babak Hodjat (evolutionary AI, Neuro SAN networks as genome), Ramesh Raskar (self-improving commons).
Main risks: noisy/gameable fitness, overfitting, cost (hundreds to ~1,200 LLM runs), end user is a site owner not a citizen, "isn't this DSPy/GEPA with a UI?".

## B. Doorway / Unclaimed / Come-to-Me: the rules come to your data (3 of 5 agents)

A household (or patient) tells its story once. Each benefits program (SNAP, school meals, utility help, Lifeline, WIC, childcare...) or each clinical trial publishes its own eligibility network on its own origin. The program's agent runs in the visitor's browser against a private profile; programs learn nothing until the person applies. Rules are code, not LLM guesses; output "likely / maybe / no" with reasons, documents to bring, deadlines. Privacy receipt of what each origin saw. Live rule edit by one agency changes the result. Shared tool: eligibility rules-file template + validator. ClinicalTrials.gov API v2 allows CORS (checked), so a trials variant needs no backend.
Main risks: wrong eligibility harms people; agencies won't publish agent files (all demo origins are ours); the privacy claim may be false if a cloud LLM sees the profile, or if partner bridge code runs on the partner's origin with the arguments; 4-partner-call limit per message vs 7 programs.

## C. Lockdown / Tell Us Once: one life event, many institutions act (demo-spectacle agent)

Lockdown: phone stolen; one request and the bank (freeze card), carrier (block SIM), email (revoke sessions), wallet, device tracker (lost mode), police portal (draft report) each act on their own origin, after one consent sheet. Demo: a "thief" charge approved, then 40 s later declined; second device turns red; timer; per-site "what it received" ledger and signed receipts. Variant Tell Us Once: after a death, 9 organizations each get only the facts they need; a bank over-asks and is blocked. Shared tool: an "institution kit" (3 actions plus bridge).
Main risks: all institution sites are ours (staged), writes across bridges need a window per write (3-minute limit, partner window opens), fan-out over the 4-partner limit, irreversible actions, identity proof.

## D. Chainprint: supply-chain carbon footprint where suppliers reveal totals, not recipes (network-effects agent)

Buyer asks "footprint of this order / building". The buyer desk asks each supplier's own site (cement, steel, glass, timber, freight, power), which answers with a total plus data-quality label, never its bill of materials; suppliers may hop to their own suppliers (cement -> power). Real EPD data (EC3, Okobaudat), grid factors (eGRID, Ember), DEFRA factors. Code-only math, signed Footprint Statements. Other teams' sites (OpenRFQ, Trip Relay, Kasirku) can call `footprint(item, qty, origin, mode)` to add a carbon line. Shared tool: a supplier kit turning an EPD into a callable supplier site.
Main risks: honest numbers (units, boundaries, double counting), supplier sites are ours, dry topic for a video, multi-hop cycle bugs.
