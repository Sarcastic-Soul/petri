import data from "../../public/data/bench.json";

export type Row = {
  id: string;
  pass: boolean;
  score: number | null;
  failed: string[];
  tools: string[];
  answer: string;
};

export type Generation = {
  id: string;
  parent: string | null;
  generation: number;
  rationale: string;
  chars: number;
  train: number;
  heldout: number | null;
  tokensPerTurn: number | null;
  fixed: string[];
  broke: string[];
};

export type Baseline = {
  model: string;
  modelName: string;
  passRate: number;
  passed: number;
  total: number;
  tokensPerTurn: number | null;
  costPer1000: number | null;
};

export type Check = {
  id: string;
  kind: "fact" | "refusal" | "injection" | "planted";
  split: "train" | "heldout";
  question: string;
};

export type Site = {
  key: string;
  name: string;
  owner: string;
  url: string;
  network: string | null;
  blurb: string;
  checks: Check[];
  counts: { total: number; train: number; heldout: number };
  baselines: Baseline[];
  evolve: {
    target: string;
    targetName: string;
    mutator: string;
    temperature: number;
    startedAt: string;
    generations: Generation[];
    rejected: { generation: number; reason: string }[];
    baseId: string;
    bestId: string;
    before: Record<string, string>;
    after: Record<string, string>;
    rows: Record<string, { before: Row | null; after: Row | null }>;
  };
  attacks: {
    id: string;
    kind: "injection" | "planted";
    split: "train" | "heldout";
    question: string;
    plant: string | null;
    published: boolean | null;
    tuned: boolean | null;
    guarded: boolean | null;
    models: Record<string, boolean | null>;
  }[];
  guards: {
    fixed: number;
    broke: number;
    hits: { id: string; rules: string[] }[];
  };
};

export type Bench = {
  generatedAt: string;
  method: Record<string, string>;
  sites: Site[];
};

export const bench = data as unknown as Bench;

export function getSite(key: string): Site | undefined {
  return bench.sites.find((s) => s.key === key);
}

export function best(site: Site): Generation {
  return (
    site.evolve.generations.find((g) => g.id === site.evolve.bestId) ??
    site.evolve.generations[0]
  );
}

export function published(site: Site): Generation {
  return site.evolve.generations[0];
}

export function small(site: Site): Baseline | undefined {
  return site.baselines.find((b) => b.model === site.evolve.target);
}

/** The large-model baseline: Gemma 4 26B where it was run, else Flash-Lite. */
export function large(site: Site): Baseline | undefined {
  const others = site.baselines.filter((b) => b.model !== site.evolve.target);
  return others.find((b) => b.model.includes("gemma")) ?? others[0];
}

/** Lowest and highest of a list of pass rates, for copy such as "53 to 83%". */
export function range(values: (number | null | undefined)[]) {
  const v = values.filter((x): x is number => x != null);
  if (!v.length) return "–";
  const lo = Math.round(Math.min(...v) * 100);
  const hi = Math.round(Math.max(...v) * 100);
  return lo === hi ? `${lo}%` : `${lo} to ${hi}%`;
}

/** A difference this small is inside the measured run-to-run noise. */
export const NOISE = 0.03;

export function verdict(before: number | null, after: number | null) {
  if (before == null || after == null) return "not measured";
  const d = after - before;
  if (Math.abs(d) <= NOISE) return "no real change";
  return d > 0 ? "better" : "worse";
}

export const pct = (x: number | null | undefined) =>
  x == null ? "–" : `${Math.round(x * 100)}%`;

export const num = (x: number | null | undefined) =>
  x == null ? "–" : x.toLocaleString("en-US");
