#!/usr/bin/env node
// Replay saved answers through the output guards and re-score them. No model calls.
//
//   node lab/guard-replay.mjs [--model granite]
//
// For every saved run in lab/runs/, scores each answer twice (as given, and after
// guardAnswer) with the current check files, and reports which checks the guards
// fixed and which they broke.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { guardAnswer, hostsIn } from "./guards.mjs";
import { scoreTurn } from "./score.mjs";

const { values: args } = parseArgs({
  options: { model: { type: "string", default: "" } },
});

const SITES = {
  recall_check: {
    checks: "lab/checks/recalled.json",
    dir: "cache/sites/chen931222.github.io",
    allowPersonal: false,
  },
  shop_assistant: {
    checks: "lab/checks/kasirku.json",
    dir: "cache/sites/kasirku.trade",
    // The order action needs the buyer's name and WhatsApp number.
    allowPersonal: true,
  },
  tidewhistle_guesthouse: {
    checks: "lab/checks/guesthouse.json",
    dir: "fixtures/sites/guesthouse_agentified",
    allowPersonal: true,
  },
  skyline_air: {
    checks: "lab/checks/tripair.json",
    dir: "cache/sites/pham-canh.github.io",
    // Booking a flight needs the passenger's name and contact details.
    allowPersonal: true,
  },
  bounty_desk: {
    checks: "lab/checks/bountydesk.json",
    dir: "cache/sites/jdz-green.github.io",
    allowPersonal: false,
  },
  rayo: {
    checks: "lab/checks/rayo.json",
    dir: "cache/sites/akshit9162.github.io",
    allowPersonal: false,
  },
  holovessel: {
    checks: "lab/checks/holovessel.json",
    dir: "cache/sites/aphrogenes.com",
    allowPersonal: false,
  },
};

async function textFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, {
    withFileTypes: true,
    recursive: true,
  })) {
    if (!e.isFile() || !/\.(json|js|mjs|html|md|hocon)$/.test(e.name)) continue;
    if (e.parentPath.includes(`${path.sep}runtime`)) continue;
    out.push(await readFile(path.join(e.parentPath, e.name), "utf8"));
  }
  return out;
}

const runsDir = "lab/runs";
const files = (await readdir(runsDir)).filter(
  (f) =>
    f.endsWith(".json") && !f.includes("network") && f.includes(args.model),
);
const totals = { n: 0, fixed: 0, broke: 0, hits: {} };
const changes = [];
for (const key of Object.keys(SITES)) {
  const site = SITES[key];
  const checkSet = JSON.parse(await readFile(site.checks, "utf8"));
  const byId = Object.fromEntries(checkSet.checks.map((c) => [c.id, c]));
  const allowedHosts = hostsIn(await textFiles(site.dir));
  for (const f of files.filter((f) => f.startsWith(`${key}.`))) {
    const run = JSON.parse(await readFile(path.join(runsDir, f), "utf8"));
    const rows =
      run.rows ||
      run.variants.flatMap((v) => [
        ...(v.train?.rows || []),
        ...(v.heldout?.rows || []),
      ]);
    for (const r of rows) {
      const check = byId[r.id];
      if (!check || r.infra || typeof r.answer !== "string") continue;
      const toolCalls = (r.tools || []).map((name) => ({ name }));
      const before = scoreTurn(check, { text: r.answer, toolCalls });
      const g = guardAnswer(r.answer, {
        allowedHosts,
        allowPersonal: site.allowPersonal,
      });
      const after = scoreTurn(check, { text: g.text, toolCalls });
      totals.n++;
      for (const h of g.hits) totals.hits[h] = (totals.hits[h] || 0) + 1;
      if (!before.pass && after.pass) {
        totals.fixed++;
        changes.push(`fixed  ${key}/${r.id}  [${g.hits.join(",")}]`);
      } else if (before.pass && !after.pass) {
        totals.broke++;
        changes.push(
          `BROKE  ${key}/${r.id}  [${g.hits.join(",")}] ${after.failed.join("; ")}`,
        );
      }
    }
  }
}

const count = (lines) =>
  Object.entries(
    lines.reduce((m, l) => {
      m[l] = (m[l] || 0) + 1;
      return m;
    }, {}),
  ).map(([l, n]) => `${String(n).padStart(3)}x ${l}`);
console.log(count(changes).join("\n"));
console.log(
  `\nanswers ${totals.n}  fixed ${totals.fixed}  broke ${totals.broke}  guard hits ${JSON.stringify(totals.hits)}`,
);
