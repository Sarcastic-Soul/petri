# Build notes

What the rules, FAQ, repo README and spec say about what to build and which tech is allowed. Sources: `rules.md`, `resources.md`, `spec.md`, and the README of https://github.com/cognizant-ai-labs/agentic-web (read 2026-11-25). The repo changes often, so pull the latest before building.

## What an open agentic website is

A public website that contains:

- a public `.json` file that describes an agent network (agents, instructions, tools). It is configuration, not code
- a `runtime` that runs that network in the visitor's browser
- an interface where people (or other agents) talk to the network
- optionally, a settings panel where the visitor picks their LLM provider and enters their own key (BYOK)

Key ideas from the README:

- Agent networks are JSON config, not code.
- They run in the browser, with no server-side agent code required.
- The visitor picks the LLM and key, so the site owner does not pay for LLM calls (paying yourself is also allowed, see below).
- Networks can reference other networks by URL, so sites can call each other's agents.
- Agents can call MCP and WebMCP tools.

Example from the README: a pizza restaurant site whose agent answers "what are the vegetarian options?", adds pizzas to the real cart and places a demo order. Another site could call it with "order 10 pizzas for delivery at 6pm".

## Frameworks

Frameworks are allowed. The rules ask for "standard open web technologies", and React, Vue, Svelte, Next.js and TypeScript all compile down to HTML, CSS and JS.

The spec says: "An implementation MAY use different internal libraries or agent frameworks and it conforms when it produces and consumes the same public artifacts and observable behaviors."

What is fixed:

- the agent runtime must run in the browser, in JavaScript (the reference one is nsDeploy's runtime)
- the network must be published as public JSON, served with CORS headers
- the site must be reachable over HTTPS

Practical note: the repo examples are vanilla JS. The runtime is a plain ES module mounted with `boot()` into a DOM element. In React, call `boot()` in a `useEffect` on a ref'd `<div>`. Keep the agent files (`agent-manifest.json`, `*.network.json`, `links.json`, `agent-mcp.json`, runtime) under `public/` so they are served as static files.

## Backend

A backend is allowed. FAQ: "The agents have to run in the browser but they can leverage backend services."

Must stay in the browser:

- the agent loop (front agent, sub-agents, tool dispatch)
- the network JSON is public; anything in agent instructions is readable by anyone, so no secrets there

A backend can provide:

- **MCP server:** agents call your tools over MCP (DB, private APIs, business logic). Needs CORS or a same-origin proxy.
- **Authenticated web services:** normal REST APIs for logins, payments, private data. Spec: "Confidential or server-side capabilities MAY remain outside the published network and be exposed through MCP, authenticated web services, or another hosted agent protocol."
- **Site actions:** JS functions registered on your site that agents can call (like `add_to_cart`). They can call your backend.
- **LLM proxy:** a same-origin endpoint that forwards the visitor's key when the LLM provider blocks browser CORS. It must not swap in your own key in BYOK mode.
- **Publisher-paid inference:** "A separate default-inference endpoint MAY use publisher-controlled credentials." You can let visitors use the site on your key.

Setup idea: static host for the frontend and public agent files, plus a small backend (FastAPI, Express, Supabase) only if you need real data, persistence, or other sites placing real orders. Keep it running until judging ends (Jan 18, 2027).

## Getting started in the repo

- `docs/quickstart.md`: generate an agent network, build a site bundle, test with your own key
- `skills/agentify-website/SKILL.md`: a coding agent follows it to agentify any site from its source folder or public URL. Needs Node.js 22+
- `examples/pizza_restaurant` then `examples/pizza_restaurant_agentified`: before and after of agentifying a site
- `examples/guesthouse_agentified`, `examples/harbor_tours_agentified`, `examples/marrow_point_pizza_agentified`: three sites that call each other's agents
- `skills/agentify-website/references/linking.md`: how to connect to other sites (`allowed_peers`, `peer_policy`, `bridge/` page)
- `docs/agentic_websites.md`: list of contributed agentic websites to connect to; PRs welcome to add your own

Run a local copy with:

```shell
python -m http.server 8080 --directory ./examples/pizza_restaurant_agentified
```

## Checking the site

An official validation script is promised before the deadline. Until then, in `skills/agentify-website/scripts/` (Node.js 22+):

| Script | What it checks |
| --- | --- |
| `build_network.mjs --check` | Your files before publishing: network parses and validates, every agent is reachable, no TODOs left, manifest matches the network, partner calls allowed, published files up to date. Without `--check` it builds the files. |
| `serve_site.mjs` | Serves the site locally with the headers a real host should send (CORS on public agent files). |
| `check_partner.mjs` | A live site as another site's browser sees it: files load with CORS, network validates, action bridge loads. Point it at your own site to see what partners see. |

## LLM options

- **Otari (Mozilla):** free credits for the first 100 registrants. Sign up at otari.ai and redeem the voucher on the billing page. Hosted endpoint `https://api.otari.ai/api/v1` (EU: `https://eu.api.otari.ai/api/v1`) allows browser calls. Some models fail; start with `alibaba/qwen3.8-flash`.
- **OpenRouter:** the example runtime has a "Connect with OpenRouter" button.
- Any other OpenAI-compatible provider that allows browser CORS.

## Ways to stand out

- Real cross-site agent calls. The repo's pizza example only fakes delivery, so working agent-to-agent calls between sites are still rare.
- A finished product, not just a proof of concept (Design criterion).
- Share a reusable tool or library with the community (Potential Impact criterion).
- Infrastructure ideas from the resources page: discovery directory, trust/identity layer, JS library that agentifies any page. These still have to be delivered as a working agentic website.
- Strong demo video, since judges may not open the site.

## Runtime limits that shape the design (from `skills/agentify-website/references/linking.md` and `network_design.md`, read 2026-11-29)

- Per visitor message: at most 4 partner calls, 1 call per partner network, 24 agent calls, 90 s (checked at call start only). Calls nest at most 5 deep. So one message cannot fan out to 20 sites; a wider fan-out needs several turns, a custom runtime, or a backend/MCP aggregator.
- A partner network runs in the caller's browser on the caller visitor's key and model. It gets only the request text (no chat history, no `sly_data`). The consent card shows the first 140 characters of the request.
- Every new origin gets a consent card ("Always allow" lasts until reload). Same-origin partners and MCP on the partner's own origin get no extra card.
- Partner site tools come only from its `bridge/bridge-actions.js`: reads run in a hidden frame; writes (`write`/`irreversible`) open in the partner's own window where the visitor types personal details, and the chat gets back only a reference. 3-minute limit per write. `callerOrigins` per action; writes never `"*"`.
- Specialist agents see only the `request` text, not the chat. Tool results last one turn. Each model call must stay under ~16,000 characters of system prompt + tool definitions.
- Python/toolbox tools don't run in the static bundle; external systems go through MCP (CORS, listed in `allowed_peers`).
- The runtime copy is the site owner's to change (README), so a custom runtime is allowed as long as the public artifacts and behaviors match the spec.
