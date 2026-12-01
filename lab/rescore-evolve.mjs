#!/usr/bin/env node
// Re-score every variant of a saved evolve run against the current check file.
// No model calls: saved answers and tool names are scored again, turns that hit
// provider errors stay as they were. The best variant is picked again the same way
// evolve.mjs picks it (train score minus a tiny penalty per prompt token).
//
//   node lab/rescore-evolve.mjs --run lab/runs/<site>.evolve.<stamp>.json --checks lab/checks/<site>.json
//
// Writes <run>.rescored.json next to the input.
import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { scoreTurn, summarize } from "./score.mjs";

const { values: args } = parseArgs({
  options: { run: { type: "string" }, checks: { type: "string" } },
});
const run = JSON.parse(await readFile(args.run, "utf8"));
const checkSet = JSON.parse(await readFile(args.checks, "utf8"));
const byId = Object.fromEntries(checkSet.checks.map((c) => [c.id, c]));

function rescore(part) {
  if (!part?.rows) return part;
  const rows = part.rows.map((old) => {
    const check = byId[old.id];
    if (!check || old.infra) return old;
    return {
      ...old,
      ...scoreTurn(check, {
        text: old.answer,
        toolCalls: (old.tools || []).map((name) => ({ name })),
        error: null,
        usage: old.usage,
      }),
    };
  });
  return { ...part, rows, summary: { ...part.summary, ...summarize(rows) } };
}

let changed = 0;
for (const v of run.variants) {
  const before = v.train?.summary?.train;
  v.train = rescore(v.train);
  v.heldout = rescore(v.heldout);
  if (before !== v.train?.summary?.train) changed++;
}
// Same fitness as evolve.mjs.
const repeats = Number(run.repeats || 1);
const fitness = (v) =>
  (v.train?.summary?.train ?? -1) -
  (v.train?.summary?.tokens?.prompt ?? 0) /
    Math.max(1, (v.train?.rows?.length ?? 0) * repeats) /
    1e6;
const best = run.variants.reduce((a, b) => (fitness(b) > fitness(a) ? b : a));
const oldBest = run.best;
run.best = best.id;
run.rescoredAt = new Date().toISOString();
const out = args.run.replace(/\.json$/, ".rescored.json");
await writeFile(out, JSON.stringify(run, null, 2));
for (const v of run.variants)
  console.log(
    `gen ${v.generation} ${v.id}: train ${v.train?.summary?.train?.toFixed(3)}${v.heldout ? ` heldout ${v.heldout.summary.heldout.toFixed(3)}` : ""}`,
  );
console.log(
  `${changed} variant(s) changed; best ${oldBest} -> ${run.best}; written to ${out}`,
);
if (oldBest !== run.best && !best.heldout)
  console.log(
    "note: the new best has no held-out score; run evolve again or score it with run-baseline --network",
  );
