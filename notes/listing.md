# Listing row for docs/agentic_websites.md (PR opened 2026-12-01: https://github.com/cognizant-ai-labs/agentic-web/pull/133)

PR to cognizant-ai-labs/agentic-web adding one row. Send from Sarcastic-Soul when ready.

Row:

|https://petri-agents.vercel.app/|Petri| Tests other agentic sites' public agent networks on a 3B model against their own facts, tunes only the instruction text, and publishes every score, diff and recorded answer, with an Arena of injection and planted attacks. Its chat runs on a free default model or your own key. Callable by peers: its bridge shares four read-only actions (bench, site report, one check, method) with every site; also WebMCP and an A2A card.| Sarcastic-Soul | [Link](https://petri-agents.vercel.app/petri.network.json) |

PR title: Add Petri to the agentic websites list

PR body:

Adds Petri (https://petri-agents.vercel.app), an evaluation and tuning lab for open agentic websites.

- Network: https://petri-agents.vercel.app/petri.network.json
- `build_network.mjs --check` passes; `check_partner.mjs https://petri-agents.vercel.app/petri` reports it can be called from other sites.
- Shares four read actions with every site (`callerOrigins: ["*"]`), all over published results.
