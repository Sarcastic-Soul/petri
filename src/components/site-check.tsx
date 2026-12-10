"use client";

import {
  ArrowRight,
  Check,
  CheckCircle,
  Copy,
  WarningCircle,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";

export type BenchRef = {
  key: string;
  name: string;
  url: string;
  network: string;
  tokensPerMsg: number | null;
  smallPass: number | null;
  smallName: string;
  largePass: number | null;
  largeName: string;
};

type Finding = {
  id: string;
  area: string;
  level: "high" | "medium" | "low";
  title: string;
  why: string;
  fix?: { label: string; lang: string; body: string };
};

type Report = {
  input: string;
  manifestUrl: string | null;
  networkUrl: string;
  brand: string | null;
  network: string | null;
  description: string | null;
  model: string | null;
  agents: { name: string; front: boolean; chars: number; tools: number }[];
  actions: { name: string; effect: string }[];
  partners: string[];
  promptTokens: number;
  turnTokens: number;
  findings: Finding[];
  good: { area: string; text: string }[];
};

const AREAS = [
  {
    id: "injection",
    name: "Prompt injection",
    ask: "Can a planted message take over the agent?",
  },
  {
    id: "talk",
    name: "Talking to other agents",
    ask: "Can other sites and agents find it and call it?",
  },
  {
    id: "fit",
    name: "Small-model fit",
    ask: "Will it work on a visitor's free or small model?",
  },
] as const;

function verdict(fs: Finding[]) {
  if (fs.some((f) => f.level === "high"))
    return { word: "Broken", color: "var(--fail)" };
  if (fs.some((f) => f.level === "medium"))
    return { word: "Needs work", color: "#8a5a00" };
  return { word: "Holds up", color: "var(--pass)" };
}

const LEVEL = {
  high: { label: "High", color: "var(--fail)" },
  medium: { label: "Medium", color: "#8a5a00" },
  low: { label: "Low", color: "var(--muted)" },
} as const;

function CopyBlock({ body, label }: { body: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-3">
        <p className="small muted">{label}</p>
        <button
          type="button"
          className="inline-flex min-h-11 shrink-0 items-center gap-2 px-3 text-sm underline decoration-1 underline-offset-4"
          onClick={async () => {
            await navigator.clipboard.writeText(body);
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }}
        >
          {done ? (
            <Check aria-hidden size={18} />
          ) : (
            <Copy aria-hidden size={18} />
          )}
          {done ? "Copied" : "Copy"}
        </button>
      </div>
      <pre
        className="mt-1 overflow-x-auto p-4 text-sm leading-relaxed"
        style={{ background: "var(--surface)" }}
      >
        <code>{body}</code>
      </pre>
    </div>
  );
}

function matchBench(r: Report, sites: BenchRef[]) {
  return sites.find(
    (s) =>
      r.networkUrl === s.network ||
      (r.manifestUrl &&
        r.manifestUrl === new URL("agent-manifest.json", s.url).href),
  );
}

function TokenBars({ r, sites }: { r: Report; sites: BenchRef[] }) {
  const rows = [
    { name: `${r.brand ?? r.network} (estimate)`, v: r.turnTokens, you: true },
    ...sites
      .filter((s) => s.tokensPerMsg)
      .map((s) => ({ name: s.name, v: s.tokensPerMsg as number, you: false })),
  ].sort((a, b) => a.v - b.v);
  const max = Math.max(...rows.map((x) => x.v), 12000);
  return (
    <figure className="mt-6">
      <figcaption className="small muted">
        Prompt tokens per visitor message. Bench sites were measured on Granite
        4.0 Micro; the line is Gemma 4 26B&apos;s free limit of 12,000 a minute.
      </figcaption>
      <ul className="mt-4 space-y-2">
        {rows.map((x) => (
          <li key={x.name} className="grid grid-cols-12 items-center gap-3">
            <span
              className={`small col-span-5 truncate md:col-span-3 ${x.you ? "font-medium" : ""}`}
            >
              {x.name}
            </span>
            <span className="relative col-span-7 h-5 md:col-span-9">
              <span
                className="absolute inset-y-0 left-0"
                style={{
                  width: `${(x.v / max) * 100}%`,
                  background: x.you ? "var(--accent)" : "var(--ink)",
                  opacity: x.you ? 1 : 0.28,
                }}
              />
              <span
                aria-hidden
                className="absolute inset-y-[-4px] w-px"
                style={{
                  left: `${(12000 / max) * 100}%`,
                  background: "var(--ink)",
                }}
              />
              <span className="tnum small absolute inset-y-0 right-0 flex items-center">
                {x.v.toLocaleString("en")}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function SiteCheck({ sites }: { sites: BenchRef[] }) {
  const id = useId();
  const [url, setUrl] = useState("");
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "loading"; url: string }
    | { kind: "error"; message: string }
    | { kind: "done"; report: Report }
  >({ kind: "idle" });
  const resultRef = useRef<HTMLDivElement>(null);

  const run = useCallback(async (target: string) => {
    const clean = target.trim();
    if (!clean) return;
    setUrl(clean);
    setState({ kind: "loading", url: clean });
    const qs = new URLSearchParams({ url: clean });
    window.history.replaceState(null, "", `/check?${qs}`);
    try {
      const res = await fetch(`/api/check?${qs}`);
      const body = await res.json();
      if (!res.ok || body.error)
        setState({
          kind: "error",
          message: body.error ?? `HTTP ${res.status}`,
        });
      else setState({ kind: "done", report: body });
    } catch {
      setState({ kind: "error", message: "Could not reach Petri. Try again." });
    }
    requestAnimationFrame(() => resultRef.current?.focus());
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("url");
    if (q) run(q);
  }, [run]);

  // The bench site the small model did worst on: a report with findings to read.
  const failing = sites
    .filter((x) => x.smallPass != null)
    .sort((x, y) => (x.smallPass ?? 1) - (y.smallPass ?? 1))[0];
  const r = state.kind === "done" ? state.report : null;
  const onBench = r ? matchBench(r, sites) : undefined;
  const order = { high: 0, medium: 1, low: 2 };

  return (
    <div data-ui>
      <form
        className="grid gap-3 md:grid-cols-12 md:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          run(url);
        }}
      >
        <div className="md:col-span-9">
          <label htmlFor={`${id}-url`} className="small block font-medium">
            Site address
          </label>
          <input
            id={`${id}-url`}
            type="text"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            placeholder="https://example.org/  or  …/name.network.json"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="mt-2 min-h-12 w-full border-2 px-4 text-base"
            style={{ borderColor: "var(--ink)", background: "var(--bg)" }}
          />
        </div>
        <button
          type="submit"
          className="btn md:col-span-3"
          disabled={state.kind === "loading"}
        >
          {state.kind === "loading" ? "Checking…" : "Check"}
          <ArrowRight aria-hidden size={20} />
        </button>
      </form>
      {failing && (
        <p className="mt-4">
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-medium"
            style={{ background: "var(--surface)" }}
            onClick={() => run(failing.url)}
          >
            <WarningCircle aria-hidden size={20} />
            See a failing example: {failing.name}
          </button>
          <span className="small muted ml-3">
            {failing.smallName} passed{" "}
            {Math.round((failing.smallPass ?? 0) * 100)}% of its checks.
          </span>
        </p>
      )}
      <p className="small mt-2">
        <span className="muted">Or try another from the bench: </span>
        {sites
          .filter((x) => x.key !== failing?.key)
          .slice(0, 4)
          .map((s, i) => (
            <span key={s.key}>
              {i > 0 && <span className="muted"> · </span>}
              <button
                type="button"
                className="link inline-flex min-h-11 items-center"
                onClick={() => run(s.url)}
              >
                {s.name}
              </button>
            </span>
          ))}
      </p>

      <div
        ref={resultRef}
        tabIndex={-1}
        aria-live="polite"
        className="mt-10 focus-visible:outline-none"
        style={{ outline: "none" }}
      >
        {state.kind === "loading" && (
          <p className="lead muted">Reading the site&apos;s agent files…</p>
        )}
        {state.kind === "error" && (
          <p
            className="lead flex items-start gap-3"
            style={{ color: "var(--fail)" }}
          >
            <WarningCircle aria-hidden size={28} className="mt-1 shrink-0" />
            {state.message}
          </p>
        )}
        {r && (
          <article aria-labelledby={`${id}-name`}>
            <h2 id={`${id}-name`} className="h-sec">
              {r.brand ?? r.network}
            </h2>
            {r.description && (
              <p className="lead mt-4 max-w-3xl">{r.description}</p>
            )}
            <p className="small muted mt-4 break-all">
              Read{" "}
              {r.manifestUrl && (
                <>
                  <a className="link" href={r.manifestUrl}>
                    agent-manifest.json
                  </a>{" "}
                  and{" "}
                </>
              )}
              <a className="link" href={r.networkUrl}>
                {r.networkUrl.split("/").pop()}
              </a>
              . None of the site&apos;s code ran.
            </p>

            <dl className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4">
              {[
                ["Agents", r.agents.length],
                [
                  "Page actions",
                  `${r.actions.length}${r.actions.some((a) => a.effect !== "read") ? ` (${r.actions.filter((a) => a.effect === "write" || a.effect === "irreversible").length} change things)` : ""}`,
                ],
                ["Partner sites", r.partners.length],
                [
                  "Tokens per message",
                  `≈ ${r.turnTokens.toLocaleString("en")}`,
                ],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <dt className="small muted">{k}</dt>
                  <dd className="tnum mt-1 text-2xl font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {r.model && (
              <p className="small muted mt-4">
                Default model in the network file: {r.model}
              </p>
            )}

            {onBench && (
              <div
                className="mt-10 p-5"
                style={{ background: "var(--field-2)" }}
              >
                <p className="font-medium">This site is on the bench.</p>
                <p className="mt-1">
                  Measured: {onBench.smallName} passed{" "}
                  {Math.round((onBench.smallPass ?? 0) * 100)}% of its checks,{" "}
                  {onBench.largeName}{" "}
                  {Math.round((onBench.largePass ?? 0) * 100)}%.{" "}
                  <Link className="link" href={`/sites/${onBench.key}`}>
                    Full report
                  </Link>
                </p>
              </div>
            )}

            <h3 className="mt-14 text-2xl font-medium">Audit</h3>
            <p className="small muted mt-2 max-w-3xl">
              Read from the site&apos;s files, so it shows what is missing, not
              a measured attack. Sites on the bench also have measured results.
            </p>
            <ul
              className="mt-6 grid gap-6 border-y-2 py-6 md:grid-cols-3"
              style={{ borderColor: "var(--ink)" }}
            >
              {AREAS.map((a) => {
                const fs = r.findings.filter((f) => f.area === a.id);
                const v = verdict(fs);
                return (
                  <li key={a.id}>
                    <a
                      className="no-underline hover:underline"
                      href={`#${id}-${a.id}`}
                    >
                      <span className="small muted block">{a.name}</span>
                      <span
                        className="mt-1 block text-2xl font-medium"
                        style={{ color: v.color }}
                      >
                        {v.word}
                      </span>
                      <span className="small muted block">
                        {fs.length ? `${fs.length} to fix` : "nothing to fix"}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>

            {AREAS.map((a) => {
              const fs = r.findings
                .filter((f) => f.area === a.id)
                .sort((x, y) => order[x.level] - order[y.level]);
              const ok = r.good.filter((g) => g.area === a.id);
              return (
                <section
                  key={a.id}
                  id={`${id}-${a.id}`}
                  aria-labelledby={`${id}-${a.id}-h`}
                  className="mt-14 scroll-mt-6"
                >
                  <h3 id={`${id}-${a.id}-h`} className="text-2xl font-medium">
                    {a.name}
                  </h3>
                  <p className="muted mt-1">{a.ask}</p>
                  {fs.length > 0 && (
                    <ol className="mt-6 space-y-8">
                      {fs.map((f) => (
                        <li
                          key={f.id}
                          className="border-t-2 pt-5"
                          style={{ borderColor: "var(--ink)" }}
                        >
                          <p
                            className="small font-medium"
                            style={{ color: LEVEL[f.level].color }}
                          >
                            {LEVEL[f.level].label}
                          </p>
                          <p className="mt-1 text-xl font-medium">{f.title}</p>
                          <p className="mt-2 max-w-3xl">{f.why}</p>
                          {f.fix && (
                            <CopyBlock body={f.fix.body} label={f.fix.label} />
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                  {ok.length > 0 && (
                    <ul className="mt-6 space-y-2">
                      {ok.map((g) => (
                        <li key={g.text} className="flex items-start gap-3">
                          <CheckCircle
                            aria-hidden
                            size={22}
                            className="mt-0.5 shrink-0"
                            style={{ color: "var(--pass)" }}
                          />
                          {g.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}

            <h3 className="mt-14 text-2xl font-medium">
              Size next to the bench
            </h3>
            <TokenBars r={r} sites={sites} />

            <h3 className="mt-14 text-2xl font-medium">
              Check it on every change
            </h3>
            <CopyBlock
              label="GitHub Actions step: Petri inspect on every push (no model, no key)"
              body={`- uses: Sarcastic-Soul/petri/action@main\n  with:\n    url: ${r.manifestUrl ? r.manifestUrl.replace(/agent-manifest\.json$/, "") : r.networkUrl}`}
            />
          </article>
        )}
      </div>
    </div>
  );
}
