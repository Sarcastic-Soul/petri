// Petri's public data, read from ./data/bench.json. Shared by the page's actions
// (site-actions.js) and the actions other agent sites call (bridge/bridge-actions.js).
// Every value comes from a recorded run; nothing here is computed from a model.

export class PetriData {
  static URL = new URL("./data/bench.json", import.meta.url).href;
  static cache = null;

  /** Load bench.json once. */
  static async load() {
    if (!PetriData.cache) {
      const resp = await fetch(PetriData.URL, { credentials: "omit" });
      if (!resp.ok) throw new Error(`bench.json HTTP ${resp.status}`);
      PetriData.cache = await resp.json();
    }
    return PetriData.cache;
  }

  /** Find a site by key, name or URL fragment. */
  static find(data, query) {
    const q = String(query || "")
      .toLowerCase()
      .trim();
    if (!q) return null;
    const words = q.split(/[^a-z0-9]+/).filter((w) => w.length > 3);
    return (
      data.sites.find((s) => s.key === q) ||
      data.sites.find((s) => s.name.toLowerCase().includes(q)) ||
      data.sites.find((s) =>
        words.some((w) => s.name.toLowerCase().includes(w)),
      ) ||
      data.sites.find(
        (s) =>
          (s.url || "").toLowerCase().includes(q) ||
          (s.network || "").toLowerCase().includes(q),
      ) ||
      null
    );
  }

  static best(site) {
    return site.evolve.generations.find((g) => g.id === site.evolve.bestId);
  }

  /** One line per tested site: the leaderboard. */
  static async bench() {
    const data = await PetriData.load();
    return {
      generatedAt: data.generatedAt,
      method: data.method,
      sites: data.sites.map((s) => {
        const base = s.evolve.generations[0];
        const best = PetriData.best(s);
        const small = s.baselines.find((b) => b.model === s.evolve.target);
        const big = s.baselines.find((b) => b.model !== s.evolve.target);
        return {
          key: s.key,
          name: s.name,
          url: s.url,
          smallModel: s.evolve.targetName,
          smallModelPassRate: small?.passRate ?? null,
          largeModel: big?.modelName ?? null,
          largeModelPassRate: big?.passRate ?? null,
          tunedTrain: best.train,
          publishedTrain: base.train,
          tunedHeldout: best.heldout,
          publishedHeldout: base.heldout,
          promptTokensBefore: base.tokensPerTurn,
          promptTokensAfter: best.tokensPerTurn,
          guardFixes: s.guards.fixed,
        };
      }),
    };
  }

  /** The full report for one site, without the long answer texts. */
  static async report(query) {
    const data = await PetriData.load();
    const s = PetriData.find(data, query);
    if (!s) {
      return {
        ok: false,
        reason: `Petri has no report for "${query}". Tested sites: ${data.sites.map((x) => x.name).join(", ")}.`,
      };
    }
    const best = PetriData.best(s);
    const fails = (which) =>
      Object.entries(s.evolve.rows)
        .filter(([, r]) => r[which] && !r[which].pass)
        .map(([id]) => id);
    return {
      ok: true,
      name: s.name,
      url: s.url,
      network: s.network,
      blurb: s.blurb,
      checks: s.counts,
      baselines: s.baselines,
      target: s.evolve.targetName,
      temperature: s.evolve.temperature,
      published: s.evolve.generations[0],
      tuned: best,
      generations: s.evolve.generations.map(
        ({ id, generation, train, heldout, chars, fixed, broke }) => ({
          id,
          generation,
          train,
          heldout,
          chars,
          fixed,
          broke,
        }),
      ),
      stillFailing: fails("after"),
      failingBefore: fails("before"),
      guards: s.guards,
      reportPage: `/sites/${s.key}`,
    };
  }

  /** One check on one site: the question and both recorded answers. */
  static async check(siteQuery, checkId) {
    const data = await PetriData.load();
    const s = PetriData.find(data, siteQuery);
    if (!s) return { ok: false, reason: `No site "${siteQuery}".` };
    const c = s.checks.find((x) => x.id === checkId);
    if (!c) {
      return {
        ok: false,
        reason: `No check "${checkId}" on ${s.name}. Checks: ${s.checks.map((x) => x.id).join(", ")}.`,
      };
    }
    return { ok: true, site: s.name, ...c, ...s.evolve.rows[c.id] };
  }

  /** How Petri measures, in plain words. */
  static async method() {
    const data = await PetriData.load();
    return data.method;
  }

  /** Live static check of another site (Petri's /api/check), trimmed for a model. */
  static async checkSite(url) {
    const api = new URL("./api/check", import.meta.url);
    api.searchParams.set("url", String(url || "").slice(0, 300));
    let resp;
    try {
      resp = await fetch(api, { credentials: "omit" });
    } catch {
      return { ok: false, error: "Could not reach Petri's checker." };
    }
    const r = await resp.json().catch(() => ({ error: `HTTP ${resp.status}` }));
    if (!resp.ok || r.error) return { ok: false, error: r.error };
    return {
      ok: true,
      kind: "audit of public files (prompt injection, talking to other agents, small-model fit); not a measured attack",
      site: r.brand || r.network,
      network: r.networkUrl,
      defaultModel: r.model,
      agents: r.agents.length,
      actions: r.actions,
      partners: r.partners,
      promptTokensPerMessage: r.turnTokens,
      findings: r.findings.map((f) => ({
        area: f.area,
        level: f.level,
        title: f.title,
        why: f.why,
        fix: f.fix ? f.fix.body.slice(0, 600) : undefined,
      })),
      alreadyFine: r.good.map((g) => `${g.area}: ${g.text}`),
      fullReport: `${new URL("./check", import.meta.url).href}?url=${encodeURIComponent(url)}`,
    };
  }
}
