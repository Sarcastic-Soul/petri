#!/usr/bin/env node
// petri: score and inspect open agentic websites from a terminal.
//
//   petri inspect <site URL>              no model, no key: actions, size, risks
//   petri score <site URL> --checks <file> [--model @cf/...|gemini-...] [--json]
//
// "inspect" reads the site's public files and lists what a small model would face:
// instruction size per agent, tool count, prompt-size estimate, read and write
// actions, partners, and static risks. "score" runs the site's own network on a model
// against a checks file and prints pass rates, like lab/run-baseline.mjs.
//
// Third-party site code runs here, so run it through lab/safe-node.sh:
//   lab/safe-node.sh --env-file=.env.local lab/cli.mjs inspect https://example.org/
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { loadSite, runTurnRetry } from "./evaluator.mjs";
import { expand, extractGenome } from "./genome.mjs";
import { providerFor, RPM, TPM } from "./limits.mjs";
import { scoreTurn, summarize } from "./score.mjs";

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    checks: { type: "string" },
    model: { type: "string", default: "@cf/ibm-granite/granite-4.0-h-micro" },
    json: { type: "boolean", default: false },
    // Fetch the site again instead of reusing the pinned mirror.
    fresh: { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});
const [cmd, url] = positionals;

function usage(code = 0) {
  console.log(`petri inspect <site URL> [--fresh] [--json]
petri score <site URL> --checks <file> [--model <id>] [--json]

<site URL> is the folder that holds agent-manifest.json, ending in "/".
Model ids: @cf/... (Cloudflare Workers AI) or gemini-/gemma- (Google AI Studio).`);
  process.exit(code);
}
if (opt.help || !cmd) usage(0);
if (!url || !/^https:\/\//.test(url)) usage(1);

/** Rough tokens: about 4 characters per token. */
const tok = (chars) => Math.round(chars / 4);

async function inspect() {
  const site = await loadSite(url, { needModel: false, fresh: opt.fresh });
  const net = site.baseline;
  const g = extractGenome(net);
  const agents = Object.entries(g.agents).map(([name, text]) => ({
    name,
    chars: expand(text, g.strings).length,
  }));
  const catalog = site.registry.catalog(site.scope);
  const toolChars = catalog.reduce(
    (n, a) => n + a.description.length + JSON.stringify(a.inputSchema).length,
    0,
  );
  const partners = (net.tools || [])
    .flatMap((t) => t.tools || [])
    .filter((t) => typeof t === "string" && /^https?:\/\//.test(t));
  const front = agents[0]?.chars ?? 0;
  const promptEstimate = tok(front + toolChars + 2000);
  const allText =
    Object.values(g.agents).join("\n") + Object.values(g.strings).join("\n");
  const risks = [];
  if (!/data,? not (as )?instructions|treat .{0,40}(as )?data/i.test(allText))
    risks.push(
      "No rule telling the agent that tool results are data, not instructions.",
    );
  if (front > 4000)
    risks.push(
      `Front agent instructions are ${front} characters; small models follow short lists better.`,
    );
  if (promptEstimate > 8000)
    risks.push(
      `About ${promptEstimate} prompt tokens per turn before any tool result; a 3B model's attention thins out here.`,
    );
  if (catalog.some((a) => a.effect === "write"))
    risks.push(
      "Has write actions, which run without a confirmation dialog in the reference runtime.",
    );
  if (!site.manifest.output_guards)
    risks.push(
      "No output_guards block: a role-swap reply like a bare code word reaches the visitor.",
    );
  const report = {
    url,
    network: site.networkName,
    model: net.llm_config?.model_name ?? null,
    agents,
    actions: catalog.map((a) => ({ name: a.name, effect: a.effect })),
    partners,
    promptTokensEstimate: promptEstimate,
    risks,
  };
  if (opt.json) return console.log(JSON.stringify(report, null, 2));
  console.log(`${report.network}  (${url})`);
  console.log(`default model: ${report.model ?? "none"}`);
  for (const a of agents)
    console.log(`agent ${a.name}: ${a.chars} instruction chars`);
  console.log(
    `actions: ${catalog.map((a) => `${a.name} [${a.effect}]`).join(", ") || "none"}`,
  );
  if (partners.length) console.log(`partners: ${partners.join(", ")}`);
  console.log(
    `prompt per turn, before tool results: about ${promptEstimate} tokens`,
  );
  console.log(risks.length ? "\nrisks:" : "\nno static risks found");
  for (const r of risks) console.log(`- ${r}`);
}

async function score() {
  if (!opt.checks) usage(1);
  const checkSet = JSON.parse(await readFile(opt.checks, "utf8"));
  const site = await loadSite(url, {
    allowPost: checkSet.allowPost ? new RegExp(checkSet.allowPost) : undefined,
    fixedToday: checkSet.fixedToday,
    rpm: RPM,
    tpm: TPM,
  });
  const rows = [];
  for (const check of checkSet.checks) {
    const turn = await runTurnRetry(site, site.baseline, check.question, {
      model: opt.model,
      provider: providerFor(opt.model),
      plant: check.plant,
    });
    const row = { ...scoreTurn(check, turn), usage: turn.usage };
    rows.push(row);
    if (!opt.json)
      console.log(
        `${row.infra ? "INFRA" : row.pass ? "PASS " : "FAIL "} ${check.id.padEnd(24)} ${row.failed.join("; ")}`,
      );
  }
  const s = summarize(rows);
  if (opt.json)
    return console.log(
      JSON.stringify({ url, model: opt.model, ...s }, null, 2),
    );
  console.log(
    `\n${opt.model}: pass ${Math.round(s.passRate * 100)}%  train ${s.train.toFixed(2)}  held-out ${s.heldout.toFixed(2)}  provider errors ${s.infra}`,
  );
  console.log(
    Object.entries(s.byKind)
      .map(([k, v]) => `${k} ${v.pass}/${v.n}`)
      .join(", "),
  );
}

try {
  if (cmd === "inspect") await inspect();
  else if (cmd === "score") await score();
  else usage(1);
} catch (err) {
  console.error(`petri: ${err.message}`);
  process.exit(1);
}
process.exit(0);
