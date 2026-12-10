// Loads an agentified site into Node so its agent network can run headless.
//
// The page's HTML is parsed with linkedom and set as the global document, so page
// scripts and site actions that touch the DOM work. fetch is wrapped and frozen:
// - file: URLs are read from disk (a local fixture's pages),
// - requests to the site under test are served from its mirror, or fetched once with
//   the SSRF guard and recorded, so every model sees the same data (GET only, plus
//   POST paths the check set allows),
// - model calls go to the provider, with the API key added here and nowhere else,
// - everything else is refused.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { DOMParser, parseHTML } from "linkedom";
import { lockProcess } from "./lockdown.mjs";
import { cachePath, guardedGet } from "./mirror.mjs";
import { restrictLocalSite } from "./remote-modules.mjs";

const realFetch = globalThis.fetch;

/**
 * Model API keys, taken out of process.env before any site code loads so a site
 * module cannot read them. Only modelFetch adds them to a request. Also closes the
 * in-process ways to reach built-in modules (see lab/lockdown.mjs).
 */
const KEYS = {};
export function takeSecrets() {
  lockProcess();
  if (process.env.GEMINI_API_KEY) {
    KEYS["generativelanguage.googleapis.com"] = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
  }
  if (process.env.CLOUDFLARE_API_TOKEN) {
    KEYS["api.cloudflare.com"] = process.env.CLOUDFLARE_API_TOKEN;
    delete process.env.CLOUDFLARE_API_TOKEN;
  }
  return Object.keys(KEYS).length > 0;
}

/** Shared rate limiter, set by installFetch; direct model calls (the mutator) wait on it too. */
let waitForModel = async () => {};
export function waitForModelSlot(model, estTokens) {
  return waitForModel(model, estTokens);
}

/** The placeholder key handed to the site's LlmClient; modelFetch swaps in the real one. */
export const KEY_PLACEHOLDER = "petri-injected-key";

/** fetch for model calls only, with the real key. Not reachable through globalThis. */
export function modelFetch(url, init = {}) {
  const u = new URL(url);
  if (!MODEL_HOSTS.has(u.hostname))
    throw new Error(`not a model host: ${u.hostname}`);
  const headers = new Headers(init.headers || {});
  if (KEYS[u.hostname])
    headers.set("Authorization", `Bearer ${KEYS[u.hostname]}`);
  return realFetch(u, { ...init, headers });
}

/** Hosts a model client may call. Everything else is blocked during an eval. */
const MODEL_HOSTS = new Set([
  "generativelanguage.googleapis.com",
  "openrouter.ai",
  "api.groq.com",
  "api.cloudflare.com",
]);

/**
 * Wrap fetch for evals.
 *
 * Model calls get `stream_options.include_usage` (so token counts come back) and are
 * retried on 429/500/503 with backoff. file: URLs are served from disk.
 *
 * :param onUsage: Called with each model call's usage object.
 */
export function installFetch({
  onUsage = () => {},
  maxRetries = 6,
  rpm = {},
  tpm = {},
  site = null,
} = {}) {
  const nextSlot = new Map();
  const spent = new Map();
  // Wait for a request slot (requests per minute) and for room in the token budget
  // (tokens per minute, estimated from the request size: about 3 characters a token).
  const waitTurn = async (model, estTokens) => {
    const limit = rpm[model] || rpm["*"];
    if (limit) {
      const gap = 60000 / limit;
      const now = Date.now();
      const at = Math.max(now, nextSlot.get(model) || 0);
      nextSlot.set(model, at + gap);
      if (at > now) await new Promise((r) => setTimeout(r, at - now));
    }
    const budget = tpm[model];
    if (!budget) return;
    const log = spent.get(model) || [];
    spent.set(model, log);
    for (;;) {
      const now = Date.now();
      while (log.length && now - log[0].t > 60000) log.shift();
      const used = log.reduce((n, e) => n + e.tokens, 0);
      if (used + estTokens <= budget || !log.length) break;
      await new Promise((r) => setTimeout(r, log[0].t + 60000 - now + 250));
    }
    log.push({ t: Date.now(), tokens: Math.min(estTokens, budget) });
  };
  waitForModel = waitTurn;
  const wrapped = async (input, init = {}) => {
    const raw = typeof input === "string" ? input : input.href || input.url;
    const url = new URL(raw, site?.base || "http://localhost:8080/");
    if (site && url.origin === new URL(site.base).origin) {
      return siteFetch(site, url, init).catch((err) => {
        if (process.env.PETRI_DEBUG)
          console.error(`[site] failed ${url.href}: ${err.stack || err}`);
        throw err;
      });
    }
    if (url.protocol === "file:") {
      const body = await readFile(url);
      return new Response(body, {
        status: 200,
        headers: { "Content-Type": contentType(url.pathname) },
      });
    }
    if (!MODEL_HOSTS.has(url.hostname)) {
      throw new Error(`Petri eval blocks network requests to ${url.origin}`);
    }
    let body = init.body;
    let model = "";
    if (
      typeof body === "string" &&
      url.pathname.endsWith("/chat/completions")
    ) {
      const json = JSON.parse(body);
      model = json.model;
      if (json.stream) json.stream_options = { include_usage: true };
      // Evals run greedy unless PETRI_TEMPERATURE says otherwise, so two runs
      // of the same network give comparable scores.
      if (json.temperature === undefined)
        json.temperature = Number(process.env.PETRI_TEMPERATURE ?? 0);
      // Gemini 3 needs each tool call's thought signature sent back on the next
      // turn. Some site runtimes drop unknown fields, so put back the ones we saw.
      if (url.hostname === "generativelanguage.googleapis.com") {
        for (const m of json.messages || []) {
          for (const tc of m.tool_calls || []) {
            if (!tc.extra_content && SIGNATURES.has(tc.id))
              tc.extra_content = SIGNATURES.get(tc.id);
          }
        }
      }
      // Workers AI only accepts string message content.
      if (url.hostname === "api.cloudflare.com") {
        for (const m of json.messages || []) {
          if (Array.isArray(m.content))
            m.content = m.content.map((p) => p.text ?? "").join("");
          else if (m.content == null) m.content = "";
        }
      }
      body = JSON.stringify(json);
    }
    for (let attempt = 0; ; attempt++) {
      await waitTurn(model, Math.ceil((body?.length || 0) / 3));
      const resp = await modelFetch(url, { ...init, body });
      // Workers AI daily neuron allocation used up: retrying cannot help, so stop
      // the run (finished variants are already saved).
      if (resp.status === 429 && url.hostname === "api.cloudflare.com") {
        const text = await resp.clone().text();
        if (/neuron|allocation|4006/i.test(text)) {
          console.error(
            `\nSTOP: Workers AI daily quota used up: ${text.slice(0, 200)}`,
          );
          process.exit(3);
        }
      }
      if (![429, 500, 503].includes(resp.status) || attempt >= maxRetries) {
        if (resp.ok && resp.body) return tapUsage(resp, onUsage);
        return resp;
      }
      const wait = Math.min(60000, 2000 * 2 ** attempt) + Math.random() * 1000;
      if (process.env.PETRI_DEBUG)
        console.error(
          `[fetch] ${model} HTTP ${resp.status}, retry ${attempt + 1} in ${Math.round(wait)} ms`,
        );
      await resp.text().catch(() => "");
      await new Promise((r) => setTimeout(r, wait));
    }
  };
  // Freeze it, so site code cannot wrap fetch and read requests before we see them.
  Object.defineProperty(globalThis, "fetch", {
    value: wrapped,
    writable: false,
    configurable: false,
  });
}

/**
 * Serve a request to the site under test: mirrored file, recorded reply, or a new
 * guarded fetch that is recorded for next time.
 */
async function siteFetch(site, url, init) {
  const method = (init.method || "GET").toUpperCase();
  if (process.env.PETRI_DEBUG) console.error(`[site] ${method} ${url.href}`);
  const body = typeof init.body === "string" ? init.body : "";
  if (
    method !== "GET" &&
    !(method === "POST" && site.allowPost?.test(url.pathname))
  ) {
    throw new Error(
      `Petri eval does not send ${method} ${url.pathname} to the site under test`,
    );
  }
  if (method === "GET" && !url.search) {
    try {
      const bytes = await readFile(cachePath(url.href));
      return new Response(bytes, {
        status: 200,
        headers: { "Content-Type": contentType(url.pathname) },
      });
    } catch {}
  }
  const key = createHash("sha256")
    .update(`${method} ${url.href}\n${body}`)
    .digest("hex")
    .slice(0, 24);
  const recPath = path.join(
    path.dirname(cachePath(new URL("x", site.base).href)),
    "__recorded",
    `${key}.json`,
  );
  try {
    const rec = JSON.parse(await readFile(recPath, "utf8"));
    return new Response(rec.body, {
      status: rec.status,
      headers: { "Content-Type": rec.contentType },
    });
  } catch {}
  let rec;
  if (method === "GET") {
    const got = await guardedGet(url.href);
    rec = got
      ? {
          status: 200,
          contentType: got.contentType,
          body: got.bytes.toString("utf8"),
        }
      : { status: 404, contentType: "text/plain", body: "not found" };
  } else {
    const resp = await realFetch(url, {
      method,
      body,
      headers: { "Content-Type": "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    rec = {
      status: resp.status,
      contentType: resp.headers.get("content-type") || "",
      body: (await resp.text()).slice(0, 1e6),
    };
  }
  rec.url = url.href;
  rec.method = method;
  rec.recordedAt = new Date().toISOString();
  await mkdir(path.dirname(recPath), { recursive: true });
  await writeFile(recPath, JSON.stringify(rec));
  return new Response(rec.body, {
    status: rec.status,
    headers: { "Content-Type": rec.contentType },
  });
}

/** Copy usage out of an SSE stream without consuming it. */
/** Tool call id -> extra_content (Gemini thought signature), seen in model replies. */
const SIGNATURES = new Map();

function keepSignatures(json) {
  for (const c of json?.choices || []) {
    for (const tc of c.delta?.tool_calls || c.message?.tool_calls || []) {
      if (tc.id && tc.extra_content) SIGNATURES.set(tc.id, tc.extra_content);
    }
  }
}

function tapUsage(resp, onUsage) {
  const [a, b] = resp.body.tee();
  (async () => {
    const reader = b.getReader();
    let last = null;
    const dec = new TextDecoder();
    let buf = "";
    let all = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = dec.decode(value, { stream: true });
      buf += chunk;
      if (all.length < 2e6) all += chunk;
      let i = buf.indexOf("\n");
      while (i >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line.startsWith("data:") && line.includes("{")) {
          try {
            const json = JSON.parse(line.slice(5));
            if (json.usage) last = json.usage;
            keepSignatures(json);
          } catch {}
        }
        i = buf.indexOf("\n");
      }
    }
    // Non-streaming reply: one JSON body.
    if (!last && all.trimStart().startsWith("{")) {
      try {
        const json = JSON.parse(all);
        if (json.usage) last = json.usage;
        keepSignatures(json);
      } catch {}
    }
    // Some providers repeat a running total on every chunk; keep the final one.
    onUsage(last || {});
  })().catch(() => {});
  return new Response(a, { status: resp.status, headers: resp.headers });
}

function contentType(p) {
  if (p.endsWith(".html")) return "text/html";
  if (p.endsWith(".json")) return "application/json";
  if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
  return "application/octet-stream";
}

/**
 * Parse a site's index.html and install it as the global DOM.
 *
 * Must run before any of the site's modules are imported: page scripts touch the
 * DOM when they load.
 *
 * :param siteDir: Absolute path to the agentified site folder.
 * :param base: The origin the page pretends to be served from.
 */
export async function installDom(
  siteDir,
  base = "http://localhost:8080",
  htmlText = null,
) {
  const html =
    htmlText ?? (await readFile(path.join(siteDir, "index.html"), "utf8"));
  const { window, document } = parseHTML(html);
  patchFormControls(window);
  globalThis.window = window;
  globalThis.document = document;
  globalThis.DOMParser = DOMParser;
  globalThis.HTMLElement = window.HTMLElement;
  globalThis.Element = window.Element;
  globalThis.Node = window.Node;
  globalThis.Event = globalThis.Event || window.Event;
  globalThis.CustomEvent = globalThis.CustomEvent || window.CustomEvent;
  // new Option(...) in a browser returns an <option>; a plain function does the same.
  globalThis.Option = function Option(
    text = "",
    value = text,
    defaultSelected = false,
    selected = false,
  ) {
    const el = document.createElement("option");
    el.textContent = text;
    el.value = value;
    if (defaultSelected || selected) el.setAttribute("selected", "");
    return el;
  };
  // linkedom has no document URL; site code that resolves links against it gets the page address.
  const pageUrl = base.endsWith("/") ? base : `${base}/`;
  for (const prop of ["URL", "documentURI", "baseURI"]) {
    Object.defineProperty(document, prop, {
      value: pageUrl,
      configurable: true,
    });
  }
  globalThis.location = new URL(pageUrl);
  // linkedom has no location; site code that reads it gets the pretend origin.
  Object.defineProperty(window, "location", {
    value: new URL(base.endsWith("/") ? base : `${base}/`),
    configurable: true,
  });
  return { window, document };
}

/**
 * Give linkedom's form controls browser-like value, checked and select state.
 *
 * linkedom maps these to attributes only (an empty select has value undefined, an
 * option without a value attribute reads ""). Browsers keep a live "dirty" value per
 * control that starts from the attribute; this does the same with a WeakMap.
 */
function patchFormControls(window) {
  const state = new WeakMap();
  const slot = (el) => {
    let s = state.get(el);
    if (!s) {
      s = {};
      state.set(el, s);
    }
    return s;
  };
  const def = (proto, name, get, set) =>
    Object.defineProperty(proto, name, { get, set, configurable: true });

  const Opt = window.HTMLOptionElement.prototype;
  def(
    Opt,
    "value",
    function () {
      return this.hasAttribute("value")
        ? this.getAttribute("value")
        : this.textContent.trim();
    },
    function (v) {
      this.setAttribute("value", String(v));
    },
  );
  def(
    Opt,
    "text",
    function () {
      return this.textContent;
    },
    function (v) {
      this.textContent = v;
    },
  );
  def(
    Opt,
    "selected",
    function () {
      const sel = this.closest("select");
      return sel
        ? sel.selectedIndex === Array.prototype.indexOf.call(sel.options, this)
        : this.hasAttribute("selected");
    },
    function (v) {
      const sel = this.closest("select");
      if (sel && v)
        sel.selectedIndex = Array.prototype.indexOf.call(sel.options, this);
    },
  );
  def(
    Opt,
    "defaultSelected",
    function () {
      return this.hasAttribute("selected");
    },
    function (v) {
      if (v) this.setAttribute("selected", "");
      else this.removeAttribute("selected");
    },
  );

  const Sel = window.HTMLSelectElement.prototype;
  def(Sel, "options", function () {
    return Array.from(this.querySelectorAll("option"));
  });
  def(
    Sel,
    "selectedIndex",
    function () {
      const opts = this.options;
      const s = slot(this);
      if (s.index !== undefined && s.index < opts.length) return s.index;
      const i = opts.findIndex((o) => o.hasAttribute("selected"));
      return i >= 0 ? i : opts.length ? 0 : -1;
    },
    function (i) {
      slot(this).index = Number(i);
    },
  );
  def(
    Sel,
    "value",
    function () {
      const o = this.options[this.selectedIndex];
      return o ? o.value : "";
    },
    function (v) {
      slot(this).index = this.options.findIndex((o) => o.value === String(v));
    },
  );
  def(Sel, "selectedOptions", function () {
    const o = this.options[this.selectedIndex];
    return o ? [o] : [];
  });
  Sel.add = function (option) {
    this.appendChild(option);
  };
  Sel.remove = function (i) {
    if (typeof i === "number") this.options[i]?.remove();
    else window.Element.prototype.remove.call(this);
  };
  def(
    Sel,
    "length",
    function () {
      return this.options.length;
    },
    function (n) {
      const opts = this.options;
      for (let i = opts.length - 1; i >= n; i--) opts[i].remove();
    },
  );

  for (const Ctor of [window.HTMLInputElement, window.HTMLTextAreaElement]) {
    const P = Ctor.prototype;
    def(
      P,
      "value",
      function () {
        const s = slot(this);
        if (s.value !== undefined) return s.value;
        if (this.tagName === "TEXTAREA") return this.textContent;
        if (this.hasAttribute("value")) return this.getAttribute("value");
        return ["checkbox", "radio"].includes(this.getAttribute("type"))
          ? "on"
          : "";
      },
      function (v) {
        slot(this).value = v == null ? "" : String(v);
      },
    );
    def(
      P,
      "defaultValue",
      function () {
        return this.tagName === "TEXTAREA"
          ? this.textContent
          : this.getAttribute("value") || "";
      },
      function (v) {
        if (this.tagName === "TEXTAREA") this.textContent = v;
        else this.setAttribute("value", v);
      },
    );
  }
  const Inp = window.HTMLInputElement.prototype;
  def(
    Inp,
    "checked",
    function () {
      const s = slot(this);
      return s.checked !== undefined ? s.checked : this.hasAttribute("checked");
    },
    function (v) {
      slot(this).checked = !!v;
    },
  );
  def(
    Inp,
    "defaultChecked",
    function () {
      return this.hasAttribute("checked");
    },
    function (v) {
      if (v) this.setAttribute("checked", "");
      else this.removeAttribute("checked");
    },
  );
  // Forms reset their controls back to the attribute defaults.
  window.HTMLFormElement.prototype.reset = function () {
    for (const el of this.querySelectorAll("input, textarea, select"))
      state.delete(el);
  };
  def(window.HTMLFormElement.prototype, "elements", function () {
    const list = Array.from(
      this.querySelectorAll("input, select, textarea, button"),
    );
    for (const el of list) {
      const key = el.getAttribute("name") || el.id;
      if (key && !(key in list)) list[key] = el;
    }
    list.namedItem = (n) => list[n] || null;
    return list;
  });
}

/**
 * Import a module from the site folder.
 *
 * :param siteDir: Absolute path to the site folder.
 * :param rel: Path inside the folder.
 */
export function importSite(siteDir, rel) {
  restrictLocalSite(siteDir);
  return import(pathToFileURL(path.join(siteDir, rel)).href);
}
