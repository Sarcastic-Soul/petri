// Fetch a public file for the site check, and nothing else.
//
// Only https on port 443, only hosts that resolve to public addresses, redirects
// followed by hand (each one checked again), a time limit and a size limit. The DNS
// answer is checked before fetch() resolves the name again, so a host that changes its
// answer in between (DNS rebinding) could still slip through; we only ever read public
// JSON and JS back, never send credentials, and the function runs on Vercel, not on a
// private network.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_BYTES = 800_000;
const TIMEOUT_MS = 6000;
const MAX_REDIRECTS = 3;

export type Got = {
  status: number;
  text: string;
  headers: Record<string, string>;
};

function v4Private(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

export function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) return v4Private(ip);
  const x = ip.toLowerCase();
  const mapped = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return v4Private(mapped[1]);
  return (
    x === "::" ||
    x === "::1" ||
    x.startsWith("fc") ||
    x.startsWith("fd") ||
    x.startsWith("fe8") ||
    x.startsWith("fe9") ||
    x.startsWith("fea") ||
    x.startsWith("feb") ||
    x.startsWith("ff")
  );
}

/** Throws with a plain message when the URL is not a public https address. */
export async function assertPublic(raw: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("That is not a web address.");
  }
  if (u.protocol !== "https:") throw new Error("Only https addresses.");
  if (u.port && u.port !== "443") throw new Error("Only the default port.");
  if (u.username || u.password)
    throw new Error("No user names in the address.");
  const host = u.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (isIP(host)) {
    if (privateAddress(host)) throw new Error("Only public sites.");
    return u;
  }
  if (
    !host.includes(".") ||
    /(^|\.)(localhost|local|internal|lan|home|corp)$/i.test(host)
  )
    throw new Error("Only public sites.");
  let addrs: { address: string }[];
  try {
    addrs = await lookup(host, { all: true });
  } catch {
    throw new Error(`Could not find ${host}.`);
  }
  if (!addrs.length || addrs.some((a) => privateAddress(a.address)))
    throw new Error("Only public sites.");
  return u;
}

async function readCapped(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > MAX_BYTES) {
      await reader.cancel();
      throw new Error("File is larger than 800 KB.");
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** GET one public file. Network errors come back as status 0, not as a throw. */
export async function safeGet(raw: string): Promise<Got> {
  let url = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    try {
      await assertPublic(url);
      const res = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          "User-Agent":
            "PetriCheck/1.0 (+https://petri-agents.vercel.app/check)",
          Accept: "application/json, text/javascript, */*;q=0.5",
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const next = res.headers.get("location");
        if (!next) return { status: res.status, text: "", headers: {} };
        url = new URL(next, url).href;
        continue;
      }
      const headers: Record<string, string> = {};
      res.headers.forEach((v, k) => {
        headers[k.toLowerCase()] = v;
      });
      return { status: res.status, text: await readCapped(res), headers };
    } catch (e) {
      return {
        status: 0,
        text: e instanceof Error ? e.message : "fetch failed",
        headers: {},
      };
    }
  }
  return { status: 0, text: "Too many redirects.", headers: {} };
}
