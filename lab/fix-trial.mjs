#!/usr/bin/env node
// Score a site's network with one site-side fix applied in the lab, to measure what
// the fix would be worth before the owner ships it. Same loop and output as
// run-baseline.mjs.
//
//   lab/safe-node.sh --env-file=.env.local lab/fix-trial.mjs --checks lab/checks/<site>.json \
//     --fix shape [--network path.json] [--models @cf/ibm-granite/granite-4.0-h-micro] [--label x]
//
// Fixes:
//   shape   website action results go to the model as short plain lines (lab/result-shape.mjs)
//   none    no fix (a same-day control run)
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { loadSite, runTurnRetry } from "./evaluator.mjs";
import { fileSafe, providerFor, RPM, TPM } from "./limits.mjs";
import { shapeAllResults } from "./result-shape.mjs";
import { scoreTurn, summarize } from "./score.mjs";

const { values: args } = parseArgs({
  options: {
    checks: { type: "string" },
    fix: { type: "string", default: "none" },
    network: { type: "string" },
    models: {
      type: "string",
      default: "@cf/ibm-granite/granite-4.0-h-micro",
    },
    only: { type: "string" },
    label: { type: "string" },
  },
});
if (!["shape", "none"].includes(args.fix))
  throw new Error(`unknown --fix ${args.fix}`);
const checkSet = JSON.parse(await readFile(args.checks, "utf8"));
const site = await loadSite(checkSet.url, {
  allowPost: checkSet.allowPost ? new RegExp(checkSet.allowPost) : undefined,
  fixedToday: checkSet.fixedToday,
  rpm: RPM,
  tpm: TPM,
});
if (args.fix === "shape") shapeAllResults(site.registry);
const config = args.network
  ? JSON.parse(await readFile(args.network, "utf8"))
  : site.baseline;
const only = args.only ? new Set(args.only.split(",")) : null;
const checks = checkSet.checks.filter((c) => !only || only.has(c.id));
const label = args.label || `fix-${args.fix}`;
await mkdir("lab/runs", { recursive: true });
for (const model of args.models.split(",")) {
  const rows = [];
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outFile = `lab/runs/${checkSet.site}.${label}.${fileSafe(model)}.${stamp}.json`;
  const save = () =>
    writeFile(
      outFile,
      JSON.stringify(
        {
          summary: { model, label, fix: args.fix, ...summarize(rows) },
          network: args.network || "published",
          rows,
        },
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
      `${mark.padEnd(5)} ${check.id.padEnd(22)} ${check.split.padEnd(7)} ${String(turn.usage.prompt).padStart(6)}tok ${turn.usage.neurons ? `${turn.usage.neurons.toFixed(1)}n ` : ""}${row.failed.join("; ")}`,
    );
  }
  const s = summarize(rows);
  await save();
  console.log(
    `\n${model} fix=${args.fix}: train ${s.train.toFixed(3)}  heldout ${s.heldout.toFixed(3)}  pass ${s.passRate.toFixed(2)}  prompt ${s.tokens.prompt}  neurons ${(s.tokens.neurons || 0).toFixed(0)}  infra ${s.infra}\nwritten to ${outFile}`,
  );
}
// Site code may leave timers running; the run is done.
process.exit(0);
