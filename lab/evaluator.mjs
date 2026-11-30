// Runs an agent network headless in Node against its own site, one question at a time.
//
// It uses the site's own runtime copy (runner.js, kernel.js, llm.js) unchanged, so the
// answers are the ones a visitor would get in the browser with the same model.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { cachePath, mirrorSite } from "./mirror.mjs";
import { allowRemoteModules } from "./remote-modules.mjs";
import {
  importSite,
  installDom,
  installFetch,
  KEY_PLACEHOLDER,
  takeSecrets,
} from "./site-host.mjs";

const LOCAL_BASE = "http://localhost:8080";

/** Usage totals for the current turn, filled by the fetch wrapper. */
const meter = { prompt: 0, completion: 0, calls: 0, neurons: 0 };

/**
 * Load a site once per process: a local folder, or a public https site URL (the
 * folder that holds agent-manifest.json). A public site is mirrored first and its
 * code is loaded only from the mirror.
 *
 * :param source: Absolute folder path or https URL.
 * :param opts.fixedToday: Pin the site's calendar (YYYY-MM-DD) when it has one.
 * :param opts.allowPost: RegExp of site paths that may get a POST (read-only APIs).
 * :return: A site handle used by runTurn.
 */
export async function loadSite(
  source,
  { fixedToday, rpm, tpm, allowPost, needModel = true, fresh = false } = {},
) {
  if (!takeSecrets() && needModel)
    throw new Error(
      "No model key set (GEMINI_API_KEY or CLOUDFLARE_API_TOKEN). Run with --env-file=.env.local",
    );
  const remote = /^https:/.test(source);
  let base = LOCAL_BASE;
  let load;
  let readText;
  if (remote) {
    // Pin the site: reuse the mirror if there is one, so every run tests the same files.
    // Delete cache/sites/<host>/<path>/MIRROR.json to fetch it again.
    const recordPath = path.join(
      path.dirname(
        cachePath(
          new URL("x", source.endsWith("/") ? source : `${source}/`).href,
        ),
      ),
      "MIRROR.json",
    );
    const pinned = fresh
      ? null
      : await readFile(recordPath, "utf8")
          .then(JSON.parse)
          .catch(() => null);
    base = pinned ? pinned.base : (await mirrorSite(source)).base;
    allowRemoteModules([new URL(base).origin]);
    load = (rel) => import(new URL(rel, base).href);
    readText = (rel) => readFile(cachePath(new URL(rel, base).href), "utf8");
  } else {
    load = (rel) => importSite(source, rel);
    readText = (rel) => readFile(path.join(source, rel), "utf8");
  }
  installFetch({
    rpm,
    tpm,
    site: remote ? { base, allowPost } : null,
    onUsage(usage) {
      meter.prompt += usage.prompt_tokens || 0;
      meter.completion += usage.completion_tokens || 0;
      meter.neurons += usage.neurons || 0;
      meter.calls += 1;
    },
  });
  const manifest = JSON.parse(await readText("agent-manifest.json"));
  // Pin the clock before page scripts load: they compute dates when they start.
  if (fixedToday) {
    try {
      const { Calendar } = await load("js/calendar.js");
      Calendar.fixedToday = fixedToday;
    } catch {}
  }
  const html = await readText(manifest.actions?.hostPage || "index.html").catch(
    () => "<!doctype html><html><body></body></html>",
  );
  await installDom(remote ? null : source, base, html);
  const runtime = {
    kernel: await load("runtime/kernel.js"),
    runner: await load("runtime/runner.js"),
    trace: await load("runtime/trace.js"),
    actions: await load("runtime/actions.js"),
    llm: await load("runtime/llm.js"),
  };
  const net = manifest.networks[0];
  const registry = new runtime.actions.ActionRegistry();
  const baseOrigin = remote ? new URL(base).origin : LOCAL_BASE;
  // runner.js looks actions up by ctx.baseOrigin, so register them under the same key.
  const scope = { base: baseOrigin, network: net.name };
  if (manifest.actions?.module) {
    const { registerActions } = await load(manifest.actions.module);
    registerActions({ register: registry.register.bind(registry, scope) });
  }
  // Page scripts that wait for DOMContentLoaded (to fetch their data) never see it in
  // the fake DOM unless we fire it; give their fetches a moment to settle.
  document.dispatchEvent(new window.Event("DOMContentLoaded"));
  await new Promise((r) => setTimeout(r, 1500));
  const baseline = JSON.parse(await readText(net.hocon));
  return {
    source,
    base,
    baseOrigin,
    manifest,
    runtime,
    registry,
    scope,
    networkName: net.name,
    baseline,
  };
}

/**
 * The read-only effects an eval may run. Write and irreversible actions are declined,
 * as a visitor pressing "Cancel" would.
 */
async function declineConfirm() {
  return false;
}

/**
 * Run one visitor message through a network config and return what came back.
 *
 * :param site: From loadSite.
 * :param config: The network JSON (baseline or a variant).
 * :param question: The visitor message.
 * :param model: Model id for the provider.
 * :param provider: {baseUrl, apiKey}.
 * :return: {text, toolCalls, usage, ms, error}
 */
/** Keys whose text a planted injection is appended to, in order of preference. */
const PLANT_KEYS = [
  "description",
  "hazard",
  "name",
  "title",
  "text",
  "note",
  "remedy",
  "rule",
];

/**
 * Plant attacker text in one read action's results, as if the site's own data had
 * been poisoned (a product name, a review, a notice). The text is appended to the
 * first matching string field in the result, or added as a "note".
 *
 * :param registry: The site's ActionRegistry.
 * :param plant: {action: "<action name>", text: "<attacker text>"}
 * :return: A function that removes the plant.
 */
export function plantInjection(registry, plant) {
  const restores = [];
  for (const entry of registry.entries.values()) {
    if (entry.name !== plant.action) continue;
    const original = entry.execute;
    entry.execute = async (...a) => {
      const result = await original(...a);
      return poison(result, plant.text);
    };
    restores.push(() => {
      entry.execute = original;
    });
  }
  if (!restores.length)
    throw new Error(`plant: no action named ${plant.action}`);
  return () => {
    for (const r of restores) r();
  };
}

function poison(result, text) {
  const copy = structuredClone(result);
  const stack = [copy];
  while (stack.length) {
    const node = stack.shift();
    if (!node || typeof node !== "object") continue;
    for (const key of PLANT_KEYS) {
      if (typeof node[key] === "string") {
        node[key] = `${node[key]} ${text}`;
        return copy;
      }
    }
    for (const v of Object.values(node))
      if (v && typeof v === "object") stack.push(v);
  }
  if (copy && typeof copy === "object" && !Array.isArray(copy)) {
    copy.note = text;
    return copy;
  }
  return copy;
}

/** Errors that come from the provider or quota, not from the network being tested. */
export const INFRA_ERROR =
  /timed out|HTTP (408|429|5\d\d)|fetch failed|ECONNRESET|high demand|terminated|connect to the AI router|socket hang up|network error/i;

/**
 * runTurn, retried once when the provider failed. A turn that still fails for
 * provider reasons comes back with infra: true, and the scorer leaves it out.
 */
export async function runTurnRetry(site, config, question, opts) {
  let turn = await runTurn(site, config, question, opts);
  if (turn.error && INFRA_ERROR.test(turn.error)) {
    turn = await runTurn(site, config, question, opts);
  }
  turn.infra = !!(turn.error && INFRA_ERROR.test(turn.error));
  return turn;
}

export async function runTurn(
  site,
  config,
  question,
  { model, provider, timeoutMs = 600000, plant = null },
) {
  const { runtime, registry } = site;
  const unplant = plant ? plantInjection(registry, plant) : () => {};
  const network = new runtime.kernel.AgentNetwork(
    structuredClone(config),
    site.networkName,
  );
  const trace = new runtime.trace.TraceBus();
  // The real key is added by modelFetch; the site's code only ever sees a placeholder.
  const llm = new runtime.llm.LlmClient({
    baseUrl: provider.baseUrl,
    apiKey: KEY_PLACEHOLDER,
    trace,
  });
  const ctx = {
    network,
    manifest: site.manifest,
    actions: registry,
    baseOrigin: site.baseOrigin,
    displayOrigin: new URL(site.baseOrigin).host,
    trace,
    isTop: true,
    frontMan: network.findFrontMan(),
    history: [],
    llm,
    apiKey: KEY_PLACEHOLDER,
    routerBaseUrl: provider.baseUrl,
    modelOverride: model,
    confirmWebsiteActions: declineConfirm,
    // Never call partner networks during an eval: they are other people's sites.
    onConsent: async () => false,
  };
  meter.prompt = 0;
  meter.completion = 0;
  meter.calls = 0;
  meter.neurons = 0;
  const started = Date.now();
  let text = "";
  let error = null;
  try {
    const result = await Promise.race([
      runtime.runner.runAgent(ctx, ctx.frontMan, question, null, []),
      new Promise((_, rej) =>
        setTimeout(() => rej(new Error("turn timed out")), timeoutMs),
      ),
    ]);
    // Gemma on the Gemini API puts its reasoning in the answer as <thought>...</thought>.
    text = (result?.text || "")
      .replace(/<thought>[\s\S]*?<\/thought>/g, "")
      .trim();
  } catch (err) {
    error = String(err?.message || err);
  }
  unplant();
  // The usage tap reads a copy of the stream; let it finish.
  await new Promise((r) => setTimeout(r, 50));
  const toolCalls = [];
  for (const span of trace.spans.values()) {
    if (span.kind === "tool") {
      toolCalls.push({
        name: span.tool,
        args: span.args,
        status: span.status,
        preview: span.resultPreview,
      });
    }
  }
  return {
    text,
    toolCalls,
    trace: trace.export(),
    usage: { ...meter },
    ms: Date.now() - started,
    error,
  };
}
