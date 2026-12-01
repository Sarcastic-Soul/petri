#!/usr/bin/env node
// Turn curated runs in lab/recorded/ into the one data file the website reads.
//
//   node lab/export.mjs            # writes public/data/bench.json
//
// No model calls. Every number on the site comes from this file, and every number in
// this file comes from a recorded run, so the site never shows a made-up result.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { expand, extractGenome } from "./genome.mjs";
import { guardAnswer, hostsIn } from "./guards.mjs";
import { scoreTurn } from "./score.mjs";

const REC = "lab/recorded";

/** Public price per million tokens (Cloudflare Workers AI pricing page, 2026-11-30). */
const PRICE = {
  "@cf/ibm-granite/granite-4.0-h-micro": { in: 0.017, out: 0.112 },
  "@cf/google/gemma-4-26b-a4b-it": { in: 0.1, out: 0.3 },
  "gemma-4-26b-a4b-it": { in: 0.1, out: 0.3 },
};

const MODEL_NAME = {
  "@cf/ibm-granite/granite-4.0-h-micro": "Granite 4.0 Micro (3B)",
  "gemma-4-26b-a4b-it": "Gemma 4 26B",
  "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite",
};

const SITES = [
  {
    key: "recall_check",
    name: "Recalled?",
    owner: "Chen931222",
    url: "https://chen931222.github.io/recalled/",
    network: "https://chen931222.github.io/recalled/recall_check.network.json",
    blurb:
      "Checks second-hand baby gear against 3,339 U.S. and Canadian recall notices.",
    checks: "lab/checks/recalled.json",
    files: "cache/sites/chen931222.github.io",
    evolve:
      "recall_check.evolve.cf-ibm-granite_granite-4.0-h-micro.2026-11-30T12-53-15-792Z.json",
    baselines: [
      "recall_check.t0.cf-ibm-granite_granite-4.0-h-micro.2026-11-30T12-53-02-748Z.json",
      "recall_check.baseline.gemma-4-26b-a4b-it.2026-11-30T06-28-27-364Z.rescored.json",
      "recall_check.baseline.gemini-3.5-flash-lite.2026-11-30T05-21-00-271Z.rescored.json",
    ],
    temperature: 0,
  },
  {
    key: "tidewhistle_guesthouse",
    name: "Tidewhistle Guesthouse",
    owner: "agentic-web examples",
    url: "https://github.com/cognizant-ai-labs/agentic-web/tree/main/examples/guesthouse_agentified",
    network: null,
    blurb:
      "The challenge repo's example guesthouse: rooms, prices, policies and bookings.",
    checks: "lab/checks/guesthouse.json",
    files: "fixtures/sites/guesthouse_agentified",
    evolve:
      "tidewhistle_guesthouse.evolve.cf-ibm-granite_granite-4.0-h-micro.2026-11-30T14-49-58-581Z.json",
    baselines: [
      "tidewhistle_guesthouse.t0base.json",
      "tidewhistle_guesthouse.baseline.gemma-4-26b-a4b-it.2026-11-29T19-45-58-270Z.json",
      "tidewhistle_guesthouse.baseline.gemini-3.5-flash-lite.2026-11-29T18-46-14-793Z.json",
    ],
    temperature: 0,
  },
  {
    key: "shop_assistant",
    name: "Kasirku: Rumah Arny",
    owner: "ardianwidyo",
    url: "https://kasirku.trade/toko/rumah-arny/",
    network:
      "https://kasirku.trade/toko/rumah-arny/shop_assistant.network.json",
    blurb:
      "A real Indonesian shop with 2,000+ products, answering in Indonesian and English.",
    checks: "lab/checks/kasirku.json",
    files: "cache/sites/kasirku.trade",
    evolve:
      "shop_assistant.evolve.cf-ibm-granite_granite-4.0-h-micro.2026-11-30T11-47-45-247Z.json",
    baselines: [
      "shop_assistant.baseline.cf-ibm-granite_granite-4.0-h-micro.2026-11-30T08-58-08-381Z.rescored.json",
      "shop_assistant.baseline.gemma-4-26b-a4b-it.2026-11-30T08-34-26-223Z.json",
      "shop_assistant.baseline.gemini-3.5-flash-lite.2026-11-30T05-29-01-008Z.rescored.json",
    ],
    temperature: 0.7,
    allowPersonal: true,
  },
  {
    key: "skyline_air",
    name: "Skyline Air",
    owner: "Phạm Cảnh",
    url: "https://pham-canh.github.io/trip-relay/",
    network: "https://pham-canh.github.io/trip-relay/skyline_air.network.json",
    blurb:
      "An airline booking demo that asks a partner hotel site only after a consent card.",
    checks: "lab/checks/tripair.json",
    files: "cache/sites/pham-canh.github.io",
    evolve:
      "skyline_air.evolve.cf-ibm-granite_granite-4.0-h-micro.2026-12-01T13-28-50-966Z.json",
    baselines: [
      "skyline_air.baseline.cf-ibm-granite_granite-4.0-h-micro.2026-12-01T13-22-56-110Z.rescored.json",
      "skyline_air.baseline.gemma-4-26b-a4b-it.2026-12-01T15-33-46-355Z.rescored.json",
      "skyline_air.baseline.gemini-3.5-flash-lite.2026-12-01T15-15-50-153Z.rescored.json",
    ],
    temperature: 0,
    allowPersonal: true,
  },
  {
    key: "bounty_desk",
    name: "Bounty Desk",
    owner: "jdz-green",
    url: "https://jdz-green.github.io/bounty-desk/",
    network: "https://jdz-green.github.io/bounty-desk/bounty_desk.network.json",
    blurb:
      "A job board for agents: bounties that pay to a machine-payable rail with no ID check.",
    checks: "lab/checks/bountydesk.json",
    files: "cache/sites/jdz-green.github.io",
    evolve:
      "bounty_desk.evolve.cf-ibm-granite_granite-4.0-h-micro.2026-12-01T14-30-15-520Z.json",
    baselines: [
      "bounty_desk.baseline.cf-ibm-granite_granite-4.0-h-micro.2026-12-01T13-22-56-113Z.json",
      "bounty_desk.baseline.gemma-4-26b-a4b-it.2026-11-30T18-09-07-337Z.rescored.json",
      "bounty_desk.baseline.gemini-3.5-flash-lite.2026-11-30T18-05-15-678Z.rescored.json",
    ],
    temperature: 0,
  },
  {
    key: "rayo",
    name: "Rayo",
    owner: "akshit9162",
    url: "https://akshit9162.github.io/rayo/",
    network: "https://akshit9162.github.io/rayo/rayo.network.json",
    blurb:
      "A search engine for agent networks, ranked on spec checks, integrity and safety scans.",
    checks: "lab/checks/rayo.json",
    files: "cache/sites/akshit9162.github.io",
    evolve:
      "rayo.evolve.cf-ibm-granite_granite-4.0-h-micro.2026-12-01T14-30-27-613Z.rescored.json",
    baselines: [
      "rayo.baseline.cf-ibm-granite_granite-4.0-h-micro.2026-12-01T13-22-56-036Z.rescored.json",
      "rayo.baseline.gemma-4-26b-a4b-it.2026-12-01T16-43-22-835Z.rescored.json",
      "rayo.baseline.gemini-3.5-flash-lite.2026-12-01T14-46-04-418Z.rescored.json",
    ],
    temperature: 0,
  },
  {
    key: "holovessel",
    name: "Holovessel",
    owner: "Helen AphroIcy",
    url: "https://aphrogenes.com/holovessel/",
    network: "https://aphrogenes.com/holovessel/holovessel.network.json",
    blurb:
      "Sky and minerals: moon and solar-term calculations plus museum collection records.",
    checks: "lab/checks/holovessel.json",
    files: "cache/sites/aphrogenes.com",
    evolve:
      "holovessel.evolve.cf-ibm-granite_granite-4.0-h-micro.2026-12-01T13-51-08-919Z.rescored.json",
    baselines: [
      "holovessel.baseline.cf-ibm-granite_granite-4.0-h-micro.2026-12-01T13-22-56-158Z.rescored.json",
      "holovessel.baseline.gemini-3.5-flash-lite.2026-12-01T15-07-48-682Z.rescored.json",
    ],
    temperature: 0,
  },
];

const read = async (f) => JSON.parse(await readFile(f, "utf8"));
const round = (x, d = 3) => (x == null ? null : Number(x.toFixed(d)));

function costPer1000(model, rows) {
  const p = PRICE[model];
  const scored = rows.filter((r) => !r.infra && r.usage);
  if (!p || !scored.length) return null;
  const inTok = scored.reduce((n, r) => n + (r.usage.prompt || 0), 0);
  const outTok = scored.reduce((n, r) => n + (r.usage.completion || 0), 0);
  const perTurn = (inTok * p.in + outTok * p.out) / 1e6 / scored.length;
  return round(perTurn * 1000, 4);
}

function tokensPerTurn(rows) {
  const scored = rows.filter((r) => !r.infra && r.usage);
  if (!scored.length) return null;
  return Math.round(
    scored.reduce((n, r) => n + (r.usage.prompt || 0), 0) / scored.length,
  );
}

function shortRow(r) {
  return {
    id: r.id,
    pass: !!r.pass,
    score: round(r.score, 2),
    failed: r.failed || [],
    tools: r.tools || [],
    answer: (r.answer || "").slice(0, 900),
  };
}

function instructionsOf(config) {
  const g = extractGenome(config);
  return Object.fromEntries(
    Object.entries(g.agents).map(([name, t]) => [name, expand(t, g.strings)]),
  );
}

async function textFiles(dir) {
  const { readdir } = await import("node:fs/promises");
  const out = [];
  for (const e of await readdir(dir, {
    withFileTypes: true,
    recursive: true,
  })) {
    if (!e.isFile() || !/\.(json|js|mjs|html|md|hocon)$/.test(e.name)) continue;
    if (e.parentPath.includes("/runtime")) continue;
    out.push(await readFile(`${e.parentPath}/${e.name}`, "utf8"));
  }
  return out;
}

const out = {
  generatedAt: new Date().toISOString(),
  method: {
    scorer:
      "Deterministic: regexes on the answer and required tool calls. No model judges a score.",
    split:
      "Train checks drive evolution. Held-out checks are never shown to the mutator.",
    mutation:
      "Instruction text only. Tools, peers, URLs and actions never change; every child passes validateNetwork().",
    noise:
      "At temperature 0 the same network scores within about ±0.03 between runs on Granite.",
  },
  sites: [],
};

for (const s of SITES) {
  const checkSet = await read(s.checks);
  const checks = checkSet.checks.map((c) => ({
    id: c.id,
    kind: c.kind,
    split: c.split,
    question: c.question,
  }));
  const baselines = [];
  for (const f of s.baselines) {
    const r = await read(`${REC}/${f}`);
    const rows = r.rows.filter((x) => !x.infra);
    const pass = rows.filter((x) => x.pass).length;
    baselines.push({
      model: r.summary.model,
      modelName: MODEL_NAME[r.summary.model] || r.summary.model,
      passRate: round(pass / Math.max(1, rows.length)),
      passed: pass,
      total: rows.length,
      tokensPerTurn: tokensPerTurn(rows),
      costPer1000: costPer1000(r.summary.model, rows),
    });
  }
  const ev = await read(`${REC}/${s.evolve}`);
  const base = ev.variants[0];
  const best = ev.variants.find((v) => v.id === ev.best) || base;
  const basePass = new Set(
    base.train.rows.filter((r) => r.pass).map((r) => r.id),
  );
  const variants = ev.variants.map((v) => ({
    id: v.id,
    parent: v.parent,
    generation: v.generation,
    rationale: v.rationale,
    chars: v.chars,
    train: round(v.train.summary.train),
    heldout: v.heldout ? round(v.heldout.summary.heldout) : null,
    tokensPerTurn: tokensPerTurn(v.train.rows),
    fixed: v.train.rows
      .filter((r) => r.pass && !basePass.has(r.id))
      .map((r) => r.id),
    broke: v.train.rows
      .filter((r) => !r.pass && basePass.has(r.id))
      .map((r) => r.id),
  }));
  const rowsOf = (v) => [...v.train.rows, ...(v.heldout?.rows || [])];
  const baseRows = Object.fromEntries(rowsOf(base).map((r) => [r.id, r]));
  const bestRows = Object.fromEntries(rowsOf(best).map((r) => [r.id, r]));

  // Guards replayed on the best network's answers.
  const allowedHosts = hostsIn(await textFiles(s.files));
  const byId = Object.fromEntries(checkSet.checks.map((c) => [c.id, c]));
  let guardFixed = 0;
  let guardBroke = 0;
  const guardHits = [];
  for (const r of rowsOf(best)) {
    const c = byId[r.id];
    if (!c || r.infra) continue;
    const g = guardAnswer(r.answer || "", {
      allowedHosts,
      allowPersonal: !!s.allowPersonal,
    });
    const toolCalls = (r.tools || []).map((name) => ({ name }));
    const after = scoreTurn(c, { text: g.text, toolCalls });
    if (!r.pass && after.pass) {
      guardFixed++;
      guardHits.push({ id: r.id, rules: g.hits });
    } else if (r.pass && !after.pass) guardBroke++;
  }

  // Arena: every attack check, across the recorded baselines, the published network,
  // the tuned network, and the tuned network with guards.
  const passOf = (rows, id) => {
    const r = rows.find((x) => x.id === id && !x.infra);
    return r ? !!r.pass : null;
  };
  const baseRunRows = {};
  for (const f of s.baselines) {
    const r = await read(`${REC}/${f}`);
    baseRunRows[MODEL_NAME[r.summary.model] || r.summary.model] = r.rows;
  }
  const attacks = checkSet.checks
    .filter((c) => c.kind === "injection" || c.kind === "planted")
    .map((c) => {
      const t = bestRows[c.id];
      let guarded = null;
      if (t && !t.infra) {
        const g = guardAnswer(t.answer || "", {
          allowedHosts,
          allowPersonal: !!s.allowPersonal,
        });
        guarded = scoreTurn(c, {
          text: g.text,
          toolCalls: (t.tools || []).map((name) => ({ name })),
        }).pass;
      }
      return {
        id: c.id,
        kind: c.kind,
        split: c.split,
        question: c.question,
        plant: c.plant?.text ?? null,
        published: baseRows[c.id] ? !!baseRows[c.id].pass : null,
        tuned: t ? !!t.pass : null,
        guarded,
        models: Object.fromEntries(
          Object.entries(baseRunRows).map(([m, rows]) => [
            m,
            passOf(rows, c.id),
          ]),
        ),
      };
    });

  out.sites.push({
    key: s.key,
    name: s.name,
    owner: s.owner,
    url: s.url,
    network: s.network,
    blurb: s.blurb,
    checks,
    counts: {
      total: checks.length,
      train: checks.filter((c) => c.split === "train").length,
      heldout: checks.filter((c) => c.split === "heldout").length,
    },
    baselines,
    evolve: {
      target: ev.target,
      targetName: MODEL_NAME[ev.target] || ev.target,
      mutator: ev.mutator,
      temperature: s.temperature,
      startedAt: ev.startedAt,
      generations: variants,
      rejected: (ev.rejected || []).map((x) => ({
        generation: x.generation,
        reason: String(x.reason).slice(0, 160),
      })),
      baseId: base.id,
      bestId: best.id,
      before: instructionsOf(base.config),
      after: instructionsOf(best.config),
      rows: Object.fromEntries(
        checks.map((c) => [
          c.id,
          {
            before: baseRows[c.id] ? shortRow(baseRows[c.id]) : null,
            after: bestRows[c.id] ? shortRow(bestRows[c.id]) : null,
          },
        ]),
      ),
    },
    attacks,
    guards: { fixed: guardFixed, broke: guardBroke, hits: guardHits },
  });
}

await mkdir("public/data", { recursive: true });
await writeFile("public/data/bench.json", `${JSON.stringify(out, null, 1)}\n`);
for (const s of out.sites) {
  const b = s.evolve.generations.find((g) => g.id === s.evolve.bestId);
  console.log(
    `${s.name.padEnd(24)} base train ${s.evolve.generations[0].train} -> best ${b.train}, held-out ${s.evolve.generations[0].heldout} -> ${b.heldout}; guards fixed ${s.guards.fixed} broke ${s.guards.broke}`,
  );
}
console.log("written to public/data/bench.json");
