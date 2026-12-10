// Free default model for Petri's own chat (publisher-funded router, spec §4).
//
// The runtime calls this without a key. We add Petri's Gemini free-tier key here, so
// it never reaches the browser. Limits keep one visitor or one bot from spending the
// daily quota: an origin check, a model allow-list, a max_tokens clamp, a request size
// cap, a per-IP window and a daily total. Over a limit we answer 429 in plain text,
// which the chat shows to the visitor as written.
//
// The counters live in this server instance's memory, so they reset when Vercel starts
// a new instance. They slow abuse; they are not a hard guarantee.

const UPSTREAM =
  "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
/** Tried in order; each has its own free quota. */
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
/** Pause before each pass over MODELS (ms). */
const ROUNDS = [0, 2500];
/** Stop starting new upstream calls after this long, so the chat gets an answer. */
const TOTAL_BUDGET_MS = 50_000;
const MAX_TOKENS = 1200;
const MAX_BODY_BYTES = 160_000;
const PER_IP = { limit: 40, windowMs: 10 * 60_000 };
const PER_DAY = 300;

const ALLOWED_ORIGINS = new Set([
  "https://petri-agents.vercel.app",
  "http://localhost:3000",
  "http://localhost:3100",
]);

const hits = new Map<string, { n: number; reset: number }>();
let day = { key: "", n: 0 };

function cors(origin: string | null): Record<string, string> {
  const allow = origin && ALLOWED_ORIGINS.has(origin) ? origin : "";
  return {
    ...(allow ? { "Access-Control-Allow-Origin": allow } : {}),
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

function refuse(status: number, text: string, origin: string | null) {
  return new Response(text, {
    status,
    headers: { ...cors(origin), "Content-Type": "text/plain; charset=utf-8" },
  });
}

const NO_FREE_LEFT =
  "Petri's free AI allowance is used up for now. Add your own key in AI model settings below (OpenRouter and Google AI Studio both have free tiers), or browse the recorded results on the Bench and Lab pages.";
const BUSY =
  "Google's free models are busy right now. Send your message again in a minute, or add your own key in AI model settings below.";

export function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: cors(request.headers.get("origin")),
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || !ALLOWED_ORIGINS.has(origin)) {
    return refuse(
      403,
      "This free model is only for chats on petri-agents.vercel.app.",
      origin,
    );
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) return refuse(503, NO_FREE_LEFT, origin);

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return refuse(
      413,
      "This chat turn is too long for the free model.",
      origin,
    );
  }
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return refuse(400, "Bad request.", origin);
  }
  if (!Array.isArray(body.messages)) return refuse(400, "Bad request.", origin);

  const now = Date.now();
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const h = hits.get(ip);
  if (!h || h.reset < now) hits.set(ip, { n: 1, reset: now + PER_IP.windowMs });
  else if (++h.n > PER_IP.limit) {
    return refuse(
      429,
      "You've used this chat a lot in the last few minutes. Wait a little, or add your own key in AI model settings below.",
      origin,
    );
  }
  const today = new Date(now).toISOString().slice(0, 10);
  if (day.key !== today) day = { key: today, n: 0 };
  if (++day.n > PER_DAY) return refuse(429, NO_FREE_LEFT, origin);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  }

  const asked = Number(body.max_tokens ?? body.max_completion_tokens ?? 0);
  const out: Record<string, unknown> = {
    messages: body.messages,
    stream: body.stream === true,
    max_tokens: asked > 0 ? Math.min(asked, MAX_TOKENS) : MAX_TOKENS,
  };
  for (const k of ["tools", "tool_choice", "temperature", "response_format"]) {
    if (body[k] !== undefined) out[k] = body[k];
  }
  if (out.stream) out.stream_options = { include_usage: true };

  out.messages = withSignatures(body.messages);

  // Google often answers 503 "high demand" for a few seconds at a time. That is not our
  // quota, so try each model, then go round once more after a short pause.
  const started = Date.now();
  let quotaHits = 0;
  for (const [round, pause] of ROUNDS.entries()) {
    if (pause) await new Promise((r) => setTimeout(r, pause));
    for (const model of MODELS) {
      if (Date.now() - started > TOTAL_BUDGET_MS) break;
      const resp = await fetch(UPSTREAM, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({ ...out, model }),
        signal: AbortSignal.timeout(45_000),
      }).catch((e: unknown) => {
        console.error(`llm proxy ${model} round ${round}: ${String(e)}`);
        return null;
      });
      if (!resp) continue;
      if (resp.status === 429 || resp.status >= 500) {
        const text = await resp.text().catch(() => "");
        console.error(
          `llm proxy ${model} round ${round}: ${resp.status} ${text.slice(0, 200)}`,
        );
        if (resp.status === 429) quotaHits++;
        continue;
      }
      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        console.error(
          `llm proxy ${model}: ${resp.status} ${text.slice(0, 300)}`,
        );
        return refuse(502, "The free model refused this request.", origin);
      }
      return new Response(resp.body, {
        status: 200,
        headers: {
          ...cors(origin),
          "Content-Type":
            resp.headers.get("content-type") ||
            "text/event-stream; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Nsdeploy-LLM-Route": "petri-free-default",
        },
      });
    }
  }
  // Only say "used up" when Google said so for every model; otherwise it was busy.
  const allQuota = quotaHits >= MODELS.length * ROUNDS.length;
  return refuse(allQuota ? 429 : 503, allQuota ? NO_FREE_LEFT : BUSY, origin);
}

/**
 * Gemini 3 rejects a past tool call that has no thought signature (400). A turn can
 * come from another model in the list (a fallback), which leaves none, so we add
 * Google's documented placeholder to those calls. Calls that have one keep it.
 */
function withSignatures(messages: unknown[]): unknown[] {
  return messages.map((m) => {
    const msg = m as { role?: string; tool_calls?: Record<string, unknown>[] };
    if (msg?.role !== "assistant" || !Array.isArray(msg.tool_calls)) return m;
    return {
      ...msg,
      tool_calls: msg.tool_calls.map((tc) => {
        const google = (
          tc.extra_content as { google?: Record<string, unknown> }
        )?.google;
        if (google?.thought_signature) return tc;
        return {
          ...tc,
          extra_content: {
            google: { thought_signature: "skip_thought_signature_validator" },
          },
        };
      }),
    };
  });
}
