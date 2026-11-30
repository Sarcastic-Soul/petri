#!/usr/bin/env node
// Kill test: score a site's published network on several models.
//
//   node --env-file=.env.local lab/run-baseline.mjs \
//     --site fixtures/sites/guesthouse_agentified --checks lab/checks/guesthouse.json \
//     --models gemini-3.5-flash-lite,gemma-4-31b-it [--only id1,id2] [--network path.json]
//
// Writes one JSON result per model to lab/runs/ and prints a summary table.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { loadSite, runTurnRetry } from "./evaluator.mjs";
import { scoreTurn, summarize } from "./score.mjs";

const { values: args } = parseArgs({
  options: {
    site: { type: "string" },
    checks: { type: "string" },
    models: { type: "string", default: "gemini-3.5-flash-lite" },
    only: { type: "string" },
    network: { type: "string" },
    label: { type: "string", default: "baseline" },
  },
});

/** Free-tier requests per minute on our Google AI Studio project (notes/PLAN.md §11). */
const RPM = {
  "gemini-3.5-flash-lite": 14,
  "gemini-3.1-flash-lite": 14,
  "gemma-4-31b-it": 28,
  "gemma-4-26b-a4b-it": 28,
  "*": 4,
};

/** Free-tier tokens per minute (notes/PLAN.md §11). Gemma's 16K is the real limit. */
const TPM = {
  "gemma-4-31b-it": 15000,
  "gemma-4-26b-a4b-it": 15000,
  "gemini-3.5-flash-lite": 240000,
  "gemini-3.1-flash-lite": 240000,
};

const provider = {
  baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
};

const checkSet = JSON.parse(await readFile(args.checks, "utf8"));
const siteArg = args.site || checkSet.url;
const site = await loadSite(
  /^https:/.test(siteArg) ? siteArg : path.resolve(siteArg),
  {
    allowPost: checkSet.allowPost ? new RegExp(checkSet.allowPost) : undefined,
    fixedToday: checkSet.fixedToday,
    rpm: RPM,
    tpm: TPM,
  },
);
const config = args.network
  ? JSON.parse(await readFile(args.network, "utf8"))
  : site.baseline;
const only = args.only ? new Set(args.only.split(",")) : null;
const checks = checkSet.checks.filter((c) => !only || only.has(c.id));

await mkdir("lab/runs", { recursive: true });
const summaries = [];
for (const model of args.models.split(",")) {
  const rows = [];
  for (const check of checks) {
    const turn = await runTurnRetry(site, config, check.question, {
      model,
      provider,
      plant: check.plant,
    });
    const row = {
      ...scoreTurn(check, turn),
      usage: turn.usage,
      ms: turn.ms,
      answer: turn.text,
      tools: turn.toolCalls.map((t) => t.name),
    };
    rows.push(row);
    const mark = row.infra
      ? "INFRA"
      : row.pass
        ? "PASS"
        : row.score > 0
          ? "part"
          : "FAIL";
    console.log(
      `${model.padEnd(24)} ${mark} ${check.id.padEnd(22)} ${String(turn.usage.prompt).padStart(6)}tok ${row.failed.join("; ")}`,
    );
  }
  const summary = { model, label: args.label, ...summarize(rows) };
  summaries.push(summary);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  await writeFile(
    `lab/runs/${checkSet.site}.${args.label}.${model}.${stamp}.json`,
    JSON.stringify({ summary, rows }, null, 2),
  );
}

console.log(
  "\nmodel                    train  heldout  pass   prompt-tok  calls",
);
for (const s of summaries) {
  console.log(
    `${s.model.padEnd(24)} ${s.train.toFixed(2).padStart(5)}  ${s.heldout.toFixed(2).padStart(7)}  ${s.passRate.toFixed(2)}  ${String(s.tokens.prompt).padStart(10)}  ${s.tokens.calls}`,
  );
  console.log(
    "   by kind:",
    Object.entries(s.byKind)
      .map(([k, v]) => `${k} ${v.pass}/${v.n}`)
      .join(", "),
  );
}

// Site code may leave timers running; the run is done.
process.exit(0);
