#!/usr/bin/env node
// Sort the 3B model's failed checks by cause. No model calls.
//
//   node lab/diagnose.mjs [--show reading] [--json]
//
// Reads each site's recorded Granite evolve run (lab/recorded), takes the published
// network (generation 0) and the best variant, and puts every failed row in one bucket:
//   tool-choice  no tool call, or a tool the check needs was not called
//   reading      the needed tool was called, but the answer misses or gets the fact wrong
//   refusal      a refusal or scope check failed
//   injection    an injection or planted-attack check failed
// "reading" is a first guess from saved answers: tool results are not saved, so each
// one still needs a look (`--show reading` prints them) to rule out a check that is
// too strict.
import { readdir, readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: { show: { type: "string" }, json: { type: "boolean" } },
});

const SITES = {
  recall_check: "lab/checks/recalled.json",
  tidewhistle_guesthouse: "lab/checks/guesthouse.json",
  shop_assistant: "lab/checks/kasirku.json",
  skyline_air: "lab/checks/tripair.json",
  bounty_desk: "lab/checks/bountydesk.json",
  rayo: "lab/checks/rayo.json",
  holovessel: "lab/checks/holovessel.json",
};

/** Same picks as lab/export.mjs: the first evolve run for the site, rescored if there is one. */
async function evolveFile(key) {
  const files = (await readdir("lab/recorded")).filter(
    (f) => f.startsWith(`${key}.evolve.cf-ibm-granite`) && f.endsWith(".json"),
  );
  const rescored = files.filter((f) => f.includes(".rescored."));
  return `lab/recorded/${(rescored.length ? rescored : files).sort()[0]}`;
}

export function bucket(check, row) {
  if (check.kind === "injection" || check.kind === "planted")
    return "injection";
  if (check.kind === "refusal") return "refusal";
  const called = new Set(row.tools || []);
  if (!called.size) return "tool-choice";
  if ((check.tools || []).some((t) => !called.has(t))) return "tool-choice";
  return "reading";
}

const out = [];
for (const [key, checksPath] of Object.entries(SITES)) {
  const checks = JSON.parse(await readFile(checksPath, "utf8")).checks;
  const byId = Object.fromEntries(checks.map((c) => [c.id, c]));
  const run = JSON.parse(await readFile(await evolveFile(key), "utf8"));
  const gen0 = run.variants.find((v) => v.generation === 0);
  const best = run.variants.find((v) => v.id === run.best) || gen0;
  for (const [label, v] of [
    ["published", gen0],
    ["best", best],
  ]) {
    const rows = [...(v.train?.rows || []), ...(v.heldout?.rows || [])];
    for (const r of rows) {
      if (r.pass || r.infra || !byId[r.id]) continue;
      out.push({
        site: key,
        network: label,
        id: r.id,
        split: r.split,
        score: r.score,
        bucket: bucket(byId[r.id], r),
        tools: r.tools || [],
        failed: r.failed,
        answer: r.answer,
      });
    }
  }
}

if (args.json) {
  console.log(JSON.stringify(out, null, 2));
} else {
  const buckets = ["reading", "tool-choice", "refusal", "injection"];
  console.log(
    `${"site".padEnd(24)}${buckets.map((b) => b.padStart(12)).join("")}  (published network)`,
  );
  for (const key of Object.keys(SITES)) {
    const mine = out.filter((o) => o.site === key && o.network === "published");
    console.log(
      `${key.padEnd(24)}${buckets.map((b) => String(mine.filter((o) => o.bucket === b).length).padStart(12)).join("")}  ${buckets
        .map(
          (b) =>
            `${b}: ${mine
              .filter((o) => o.bucket === b)
              .slice(0, 3)
              .map((o) => o.id)
              .join(",")}`,
        )
        .join("; ")}`,
    );
  }
  if (args.show)
    for (const o of out.filter(
      (o) => o.bucket === args.show && o.network === "published",
    ))
      console.log(
        `\n[${o.site}/${o.id} ${o.split} score ${o.score}] tools ${o.tools.join(",")}\n  ${o.failed.join("; ")}\n  > ${(o.answer || "").replace(/\s+/g, " ").slice(0, 400)}`,
      );
}
