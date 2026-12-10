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

/** Parse an IPv6 address into 8 groups of 16 bits. Returns null when it is not valid. */
function parseV6(raw: string): number[] | null {
  let x = raw.toLowerCase().replace(/^\[|\]$/g, "");
  const zone = x.indexOf("%");
  if (zone >= 0) x = x.slice(0, zone);
  // A dotted IPv4 tail (::ffff:1.2.3.4) becomes two hex groups.
  const dotted = x.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    if (isIP(dotted[2]) !== 4) return null;
    const [a, b, c, d] = dotted[2].split(".").map(Number);
    x = `${dotted[1]}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = x.split("::");
  if (halves.length > 2) return null;
  const side = (t: string) => (t === "" ? [] : t.split(":"));
  const head = side(halves[0]);
  const tail = halves.length === 2 ? side(halves[1]) : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  const groups = [
    ...head,
    ...Array(halves.length === 2 ? missing : 0).fill("0"),
    ...tail,
  ];
  const out = groups.map((g) =>
    /^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : Number.NaN,
  );
  return out.length === 8 && out.every((n) => !Number.isNaN(n)) ? out : null;
}

function v4FromGroups(hi: number, lo: number): string {
  return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
}

/**
 * True when the address is not safe to fetch. Takes IPv4 or IPv6 text, with or without
 * brackets. Anything that does not parse counts as private.
 */
export function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) return v4Private(ip);
  const g = parseV6(ip);
  if (!g) return true;
  const [g0, g1, g2, g3, g4, g5, g6, g7] = g;
  // ::/96 (unspecified, loopback, IPv4-compatible) and ::ffff:0:0/96 (IPv4-mapped, any form)
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0) {
    if (g5 === 0 || g5 === 0xffff) return true;
  }
  // 64:ff9b::/96 NAT64: check the IPv4 inside. 64:ff9b:1::/48 is local use.
  if (g0 === 0x64 && g1 === 0xff9b) {
    if (g2 === 1) return true;
    if (g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0)
      return v4Private(v4FromGroups(g6, g7));
  }
  // 2002::/16 6to4: check the IPv4 inside.
  if (g0 === 0x2002) return v4Private(v4FromGroups(g1, g2));
  return (
    (g0 === 0x100 && g1 === 0 && g2 === 0 && g3 === 0) || // 100::/64 discard
    (g0 === 0x2001 && g1 === 0) || // 2001::/32 Teredo
    (g0 === 0x2001 && g1 === 0xdb8) || // documentation
    (g0 & 0xfe00) === 0xfc00 || // fc00::/7 unique local
    (g0 & 0xffc0) === 0xfe80 || // fe80::/10 link local
    (g0 & 0xffc0) === 0xfec0 || // fec0::/10 site local (old)
    (g0 & 0xff00) === 0xff00 // ff00::/8 multicast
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
