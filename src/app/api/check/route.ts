// Live site check: GET /api/check?url=<any page of an open agentic website>.
//
// Reads the site's public agent files and returns what a small model will face there
// (src/lib/check/analyze.mjs). No model call and none of the site's code runs, so it
// costs nothing but a few fetches. Public and read-only, so any origin may call it:
// Petri's own agents and other sites' agents use it too.
//
// Limits: 12 fetches per check, a per-IP window, a daily total and a 10-minute cache.
// The counters live in this instance's memory and reset when Vercel starts a new one.

import { analyzeSite } from "@/lib/check/analyze.mjs";
import { safeGet } from "@/lib/check/safe-get";

const MAX_FETCHES = 12;
const PER_IP_DEFAULT = 20;
const PER_IP_WINDOW_MS = 10 * 60_000;

// Read on every request. Only tests set PETRI_CHECK_PER_IP; bad values fall back to 20.
function perIpLimit(): number {
  const n = Number(process.env.PETRI_CHECK_PER_IP);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : PER_IP_DEFAULT;
}
const PER_DAY = 3000;
const CACHE_MS = 10 * 60_000;

const hits = new Map<string, { n: number; reset: number }>();
let day = { key: "", n: 0 };
const cache = new Map<string, { at: number; body: unknown }>();

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Max-Age": "600",
};

function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { ...CORS, "Cache-Control": "no-store" },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url")?.trim() ?? "";
  if (!raw) return reply({ error: "Add ?url=<the site's address>." }, 400);
  const input = /^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`;
  let key: string;
  try {
    key = new URL(input).href;
  } catch {
    return reply({ error: "That is not a web address." }, 400);
  }

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return reply(hit.body);

  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  if (day.key !== today) day = { key: today, n: 0 };
  if (++day.n > PER_DAY)
    return reply({ error: "Petri's daily check limit is used up." }, 429);
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const h = hits.get(ip);
  if (!h || h.reset < now)
    hits.set(ip, { n: 1, reset: now + PER_IP_WINDOW_MS });
  else if (++h.n > perIpLimit())
    return reply(
      { error: "Too many checks from here. Try again in a few minutes." },
      429,
    );

  let fetches = 0;
  const get = async (url: string) => {
    if (++fetches > MAX_FETCHES)
      return { status: 0, text: "fetch limit", headers: {} };
    return safeGet(url);
  };
  try {
    const report = await analyzeSite(key, get);
    if (!("error" in report)) cache.set(key, { at: now, body: report });
    if (cache.size > 500) cache.delete(cache.keys().next().value as string);
    return reply(report, "error" in report ? 422 : 200);
  } catch (e) {
    return reply(
      { error: e instanceof Error ? e.message : "The check failed." },
      500,
    );
  }
}
