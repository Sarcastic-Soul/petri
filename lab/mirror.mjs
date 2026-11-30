#!/usr/bin/env node
// Download a public agentic site's agent files into cache/sites/<host>/<path>.
//
//   node lab/mirror.mjs https://chen931222.github.io/recalled/
//
// This script never runs the site's code. It reads agent-manifest.json, the network
// JSON, the host page and the actions module, then follows JS imports (static and
// literal dynamic) on the same origin. Only https, only the site's own origin, no
// private addresses, size and time limits. A sha256 of every file goes in
// cache/sites/<host>/<path>/MIRROR.json, so a run can say exactly what it tested.
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { mkdir, writeFile } from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";

// Keep Node's own fetch: the eval later replaces globalThis.fetch with a wrapper
// that calls guardedGet, which would otherwise call itself.
const nativeFetch = globalThis.fetch;

const MAX_BYTES = 4 * 1024 * 1024;
const TIMEOUT_MS = 15000;
export const CACHE_ROOT = path.resolve("cache/sites");

/** True for loopback, private, link-local and similar addresses. */
function privateAddress(ip) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    return (
      v === "::1" ||
      v.startsWith("fc") ||
      v.startsWith("fd") ||
      v.startsWith("fe80") ||
      v.startsWith("::ffff:") ||
      v === "::"
    );
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

/**
 * Fetch one public URL with the SSRF guard.
 *
 * :return: {bytes, contentType} or null on 404.
 */
export async function guardedGet(url, hops = 0) {
  const u = new URL(url);
  if (u.protocol !== "https:") throw new Error(`only https is allowed: ${url}`);
  for (const { address } of await lookup(u.hostname, { all: true })) {
    if (privateAddress(address))
      throw new Error(`${u.hostname} resolves to a private address`);
  }
  const resp = await nativeFetch(u, {
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "User-Agent": "petri-mirror/0.1" },
  });
  if (resp.status === 404) return null;
  if (resp.status >= 300 && resp.status < 400) {
    // Follow up to 3 redirects that stay on the same origin (for example
    // /index.html -> /); refuse any that leave it.
    const to = resp.headers.get("location");
    const next = to ? new URL(to, u) : null;
    if (!next || next.origin !== u.origin || hops >= 3)
      throw new Error(`redirect refused for ${url}`);
    return guardedGet(next.href, hops + 1);
  }
  if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
  const bytes = Buffer.from(await resp.arrayBuffer());
  if (bytes.length > MAX_BYTES)
    throw new Error(`${url} is over ${MAX_BYTES} bytes`);
  return { bytes, contentType: resp.headers.get("content-type") || "" };
}

/** Where a URL on the site is stored on disk. */
export function cachePath(url) {
  const u = new URL(url);
  let p = decodeURIComponent(u.pathname);
  if (p.endsWith("/")) p += "index.html";
  const out = path.join(CACHE_ROOT, u.host, p);
  if (!out.startsWith(path.join(CACHE_ROOT, u.host)))
    throw new Error(`bad path ${url}`);
  return out;
}

const IMPORT_RES = [
  /(?:^|[;\s}])import\s+(?:[\w*{}\s,$]+?\s+from\s+)?["']([^"']+)["']/g,
  /(?:^|[;\s}])export\s+(?:\*|\{[^}]*\})\s+from\s+["']([^"']+)["']/g,
  /import\(\s*["']([^"']+)["']\s*\)/g,
];

/** Literal module specifiers in a JS source. Bare specifiers are reported, not followed. */
export function importsOf(source) {
  const out = new Set();
  for (const re of IMPORT_RES)
    for (const m of source.matchAll(re)) out.add(m[1]);
  return [...out];
}

/**
 * Mirror a site.
 *
 * :param siteUrl: The folder that holds agent-manifest.json, ending in "/".
 * :return: {base, manifest, files, skipped}
 */
export async function mirrorSite(siteUrl) {
  const base = new URL(siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`);
  const files = {};
  const skipped = [];
  const save = async (url) => {
    if (url in files) return files[url];
    const got = await guardedGet(url);
    if (!got) {
      files[url] = null;
      return null;
    }
    const out = cachePath(url);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, got.bytes);
    files[url] = {
      sha256: createHash("sha256").update(got.bytes).digest("hex"),
      bytes: got.bytes.length,
    };
    return got.bytes;
  };

  const manifestBytes = await save(new URL("agent-manifest.json", base).href);
  if (!manifestBytes) throw new Error(`no agent-manifest.json at ${base}`);
  const manifest = JSON.parse(manifestBytes.toString("utf8"));
  const net = manifest.networks?.[0];
  if (!net?.hocon) throw new Error("manifest has no networks[0].hocon");
  await save(new URL(net.hocon, base).href);
  await save(new URL(manifest.actions?.hostPage || "index.html", base).href);
  for (const p of ["links.json", "policies.html"])
    await save(new URL(p, base).href).catch(() => null);

  // Follow JS imports from the runtime entry points and the actions module.
  const queue = [
    ...["kernel.js", "runner.js", "trace.js", "actions.js", "llm.js"].map(
      (f) => new URL(`runtime/${f}`, base).href,
    ),
  ];
  if (manifest.actions?.module)
    queue.push(new URL(manifest.actions.module, base).href);
  const seen = new Set();
  while (queue.length) {
    const url = queue.shift().split("?")[0].split("#")[0];
    if (seen.has(url)) continue;
    seen.add(url);
    if (new URL(url).origin !== base.origin) {
      skipped.push(`${url} (other origin)`);
      continue;
    }
    const bytes = await save(url);
    if (!bytes) {
      skipped.push(`${url} (404)`);
      continue;
    }
    for (const spec of importsOf(bytes.toString("utf8"))) {
      if (/^(\.{0,2}\/|https:)/.test(spec)) queue.push(new URL(spec, url).href);
      else skipped.push(`${spec} (bare specifier in ${url})`);
    }
  }

  const record = {
    base: base.href,
    fetchedAt: new Date().toISOString(),
    network: net.name,
    files,
    skipped,
  };
  const recordPath = path.join(
    path.dirname(cachePath(new URL("x", base).href)),
    "MIRROR.json",
  );
  await writeFile(recordPath, JSON.stringify(record, null, 2));
  return {
    base: base.href,
    manifest,
    files,
    skipped,
    dir: path.dirname(recordPath),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const url of process.argv.slice(2)) {
    const r = await mirrorSite(url);
    const n = Object.values(r.files).filter(Boolean).length;
    console.log(`${r.base}: ${n} files into ${r.dir}`);
    for (const s of r.skipped) console.log(`  skipped ${s}`);
  }
}
