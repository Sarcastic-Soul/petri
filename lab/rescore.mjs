#!/usr/bin/env node
// Re-score a saved baseline run against the current check file, without new model
// calls, and run again only the turns that failed for provider reasons.
//
//   lab/safe-node.sh --env-file=.env.local lab/rescore.mjs --run lab/runs/<file>.json --checks lab/checks/<site>.json
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { INFRA_ERROR, loadSite, runTurnRetry } from "./evaluator.mjs";
import { scoreTurn, summarize } from "./score.mjs";

const { values: args } = parseArgs({
  options: {
    run: { type: "string" },
    checks: { type: "string" },
    site: { type: "string" },
  },
});

const prior = JSON.parse(await readFile(args.run, "utf8"));
const checkSet = JSON.parse(await readFile(args.checks, "utf8"));
const model = prior.summary.model;
const byId = Object.fromEntries(checkSet.checks.map((c) => [c.id, c]));

const isInfra = (r) =>
  r.infra ||
  r.failed.some((f) => /^(error|infra): /.test(f) && INFRA_ERROR.test(f));
let site = null;
const rows = [];
for (const old of prior.rows) {
  const check = byId[old.id];
  if (!check) continue;
  let turn;
  if (isInfra(old)) {
    if (!site) {
      const src = args.site || checkSet.url;
      site = await loadSite(/^https:/.test(src) ? src : path.resolve(src), {
        fixedToday: checkSet.fixedToday,
        allowPost: checkSet.allowPost
          ? new RegExp(checkSet.allowPost)
          : undefined,
        rpm: { "*": 14 },
        tpm: { "gemma-4-31b-it": 15000, "gemma-4-26b-a4b-it": 15000 },
      });
    }
    turn = await runTurnRetry(site, site.baseline, check.question, {
      model,
      provider: {
        baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      },
      plant: check.plant,
    });
    turn = { ...turn, tools: turn.toolCalls.map((t) => t.name) };
    console.log(`rerun ${old.id}: ${turn.infra ? "still INFRA" : "answered"}`);
  } else {
    turn = {
      text: old.answer,
      toolCalls: old.tools.map((name) => ({ name })),
      error: null,
      usage: old.usage,
      ms: old.ms,
      tools: old.tools,
    };
  }
  const row = {
    ...scoreTurn(check, turn),
    usage: turn.usage,
    ms: turn.ms,
    answer: turn.text,
    tools: turn.tools,
  };
  rows.push(row);
  console.log(
    `${row.infra ? "INFRA" : row.pass ? "PASS" : row.score > 0 ? "part" : "FAIL"} ${old.id.padEnd(22)} ${row.failed.join("; ")}`,
  );
}
const summary = {
  ...prior.summary,
  ...summarize(rows),
  rescoredAt: new Date().toISOString(),
};
const out = args.run.replace(/\.json$/, ".rescored.json");
await writeFile(out, JSON.stringify({ summary, rows }, null, 2));
console.log(
  `\n${model}: train ${summary.train.toFixed(2)}  heldout ${summary.heldout.toFixed(2)}  pass ${summary.passRate.toFixed(2)}  infra ${summary.infra}`,
);
console.log(
  "by kind:",
  Object.entries(summary.byKind)
    .map(([k, v]) => `${k} ${v.pass}/${v.n}`)
    .join(", "),
);
console.log(`written to ${out}`);
process.exit(0);
