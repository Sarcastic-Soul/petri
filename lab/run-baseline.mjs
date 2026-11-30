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
import { fileSafe, providerFor, RPM, TPM } from "./limits.mjs";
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
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outFile = `lab/runs/${checkSet.site}.${args.label}.${fileSafe(model)}.${stamp}.json`;
  // Save after every check, so a killed run keeps what it finished.
  const save = () =>
    writeFile(
      outFile,
      JSON.stringify(
        { summary: { model, label: args.label, ...summarize(rows) }, rows },
        null,
        2,
      ),
    );
  for (const check of checks) {
    const turn = await runTurnRetry(site, config, check.question, {
      model,
      provider: providerFor(model),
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
    await save();
    const mark = row.infra
      ? "INFRA"
      : row.pass
        ? "PASS"
        : row.score > 0
          ? "part"
          : "FAIL";
    console.log(
      `${model.padEnd(24)} ${mark} ${check.id.padEnd(22)} ${String(turn.usage.prompt).padStart(6)}tok ${turn.usage.neurons ? `${turn.usage.neurons.toFixed(1)}n ` : ""}${row.failed.join("; ")}`,
    );
  }
  const summary = { model, label: args.label, ...summarize(rows) };
  summaries.push(summary);
  await save();
}

console.log(
  "\nmodel                    train  heldout  pass   prompt-tok  calls",
);
for (const s of summaries) {
  console.log(
    `${s.model.padEnd(24)} ${s.train.toFixed(2).padStart(5)}  ${s.heldout.toFixed(2).padStart(7)}  ${s.passRate.toFixed(2)}  ${String(s.tokens.prompt).padStart(10)}  ${s.tokens.calls}${s.tokens.neurons ? `  ${s.tokens.neurons.toFixed(0)} neurons` : ""}`,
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
