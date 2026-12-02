// llms.txt: a plain summary of the site for AI agents and crawlers (llmstxt.org).
// Built at build time from the same bench.json the pages read.
import { bench, best, large, pct, published, small } from "@/lib/bench";

const BASE = "https://petri-agents.vercel.app";

export function GET() {
  const lines = [
    "# Petri",
    "",
    "> Petri audits agentic websites in three areas: prompt injection, talking to other agents, and fit for a visitor's small model. It reports what is broken and how to fix it. Paste any site at " +
      `${BASE}/check (or GET ${BASE}/api/check?url=...). The audit reads public files only and runs no model; its findings are backed by measured runs on seven real sites, where Petri scored each site's agents on a 3B model against the site's own facts, tried tuning the instruction text, and published every score, diff and recorded answer. Scoring is deterministic code, never a model judge.`,
    "",
    "Petri is itself an open agentic website. Call its agent network at " +
      `${BASE}/petri (manifest ${BASE}/agent-manifest.json). Its bridge shares five read actions with every site: get_bench, get_site_report, get_check, get_method, check_site (live static check of any agentic site; also GET ${BASE}/api/check?url=...).`,
    "",
    "## Results",
    "",
    ...bench.sites.map((s) => {
      const b = published(s);
      const t = best(s);
      return `- [${s.name}](${BASE}/sites/${s.key}): published network passes ${pct(large(s)?.passRate)} on ${large(s)?.modelName ?? "a large model"} and ${pct(small(s)?.passRate)} on ${s.evolve.targetName}. Tuning: train ${pct(b.train)} -> ${pct(t.train)}, held-out ${pct(b.heldout)} -> ${pct(t.heldout)}.`;
    }),
    "",
    "## Pages",
    "",
    `- [Audit](${BASE}/check): audit any agentic site (prompt injection, agent-to-agent calls, small-model fit) with fixes`,
    `- [Bench](${BASE}/): leaderboard, model switch, quoted answers`,
    `- [Lab](${BASE}/lab): step-through replay of a recorded tuning run, how to run the lab`,
    `- [Arena](${BASE}/arena): every injection and planted attack, per model and version`,
    `- [Method](${BASE}/method): checks, scoring, train and held-out split, mutation rules, noise, guards`,
    `- [Ask](${BASE}/ask): chat with Petri's own agent (free default model or your own key)`,
    "",
    "## Data",
    "",
    `- [bench.json](${BASE}/data/bench.json): all scores, generations, checks and recorded answers (CORS *)`,
    `- [Agent network](${BASE}/petri.network.json)`,
    `- [A2A agent card](${BASE}/.well-known/agent-card.json)`,
    "",
    "## Optional",
    "",
    "- [Source](https://github.com/Sarcastic-Soul/petri)",
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
