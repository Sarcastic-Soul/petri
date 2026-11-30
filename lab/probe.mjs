#!/usr/bin/env node
// Call a site's actions directly, with no model, to read the facts checks are built from.
//
//   node lab/probe.mjs <site folder or https URL> [action] [json args] [--allow-post regex]
//
// With no action it lists the site's actions and their input schemas.
import path from "node:path";
import { loadSite } from "./evaluator.mjs";

const argv = process.argv.slice(2);
const postAt = argv.indexOf("--allow-post");
const allowPost =
  postAt >= 0 ? new RegExp(argv.splice(postAt, 2)[1]) : undefined;
const [source, action, json] = argv;
const site = await loadSite(
  /^https:/.test(source) ? source : path.resolve(source),
  { needModel: false, allowPost },
);
const catalog = site.registry.catalog(site.scope);
if (!action) {
  for (const a of catalog)
    console.log(
      `${a.name} [${a.effect}]\n  ${a.description}\n  ${JSON.stringify(a.inputSchema)}`,
    );
  process.exit(0);
}
const entry = catalog.find((a) => a.name === action);
if (!entry) throw new Error(`no action ${action}`);
if (entry.effect !== "read")
  throw new Error(`${action} is ${entry.effect}; probe runs read actions only`);
const plan = site.registry.prepare({
  kind: "action",
  action: entry.ref,
  arguments: JSON.parse(json || "{}"),
});
// Only read actions get here (checked above), so approving the confirm is safe.
const out = await site.registry.execute(plan, async () => true, "probe");
// Runtime versions differ: older ones return a list of receipts, newer ones an object.
const receipt = Array.isArray(out) ? out[0] : out?.receipts?.[0] || out;
console.log(JSON.stringify(receipt.result ?? receipt, null, 1));

// Site code may leave timers running; the run is done.
process.exit(0);
