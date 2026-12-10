"use client";

import { ArrowCounterClockwise, Pause, Play } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Check, Generation, Row } from "@/lib/bench";

type Props = {
  siteName: string;
  target: string;
  checks: Check[];
  generations: Generation[];
  bestId: string;
  rows: Record<string, { before: Row | null; after: Row | null }>;
};

/**
 * Replays a recorded run: the published network's answers check by check, then each
 * generation's train score, then the best version's answers. Nothing here calls a
 * model; it steps through what was recorded.
 */
export function Replay(props: Props) {
  const steps = useMemo(() => {
    const s: {
      kind: "check" | "gen";
      label: string;
      detail: string;
      ok?: boolean;
    }[] = [];
    for (const c of props.checks) {
      const r = props.rows[c.id]?.before;
      if (!r) continue;
      s.push({
        kind: "check",
        label: `Published · ${c.question}`,
        detail: r.pass ? "pass" : r.failed.join("; ") || "fail",
        ok: r.pass,
      });
    }
    for (const g of props.generations.slice(1)) {
      s.push({
        kind: "gen",
        label: `Generation ${g.generation}: ${g.rationale}`,
        detail: `train ${Math.round(g.train * 100)}%${g.fixed.length ? `, fixed ${g.fixed.join(", ")}` : ""}${g.broke.length ? `, broke ${g.broke.join(", ")}` : ""}`,
        ok: g.broke.length === 0,
      });
    }
    for (const c of props.checks) {
      const r = props.rows[c.id]?.after;
      if (!r) continue;
      s.push({
        kind: "check",
        label: `Tuned · ${c.question}`,
        detail: r.pass ? "pass" : r.failed.join("; ") || "fail",
        ok: r.pass,
      });
    }
    return s;
  }, [props]);

  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const logRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (!playing) return;
    if (i >= steps.length) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setI((n) => n + 1), 550);
    return () => clearTimeout(t);
  }, [playing, i, steps.length]);

  useEffect(() => {
    if (i === 0) return;
    logRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [i]);

  const done = steps.slice(0, i);
  const pass = done.filter((s) => s.kind === "check" && s.ok).length;
  const total = done.filter((s) => s.kind === "check").length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (i >= steps.length) setI(0);
            setPlaying((p) => !p);
          }}
        >
          {playing ? (
            <>
              <Pause weight="fill" aria-hidden="true" /> Pause
            </>
          ) : (
            <>
              <Play weight="fill" aria-hidden="true" />{" "}
              {i === 0
                ? "Replay the run"
                : i >= steps.length
                  ? "Replay again"
                  : "Continue"}
            </>
          )}
        </button>
        <button
          type="button"
          className="inline-flex min-h-12 items-center gap-2 rounded-full px-4"
          style={{ background: "var(--surface)" }}
          onClick={() => {
            setPlaying(false);
            setI(0);
          }}
        >
          <ArrowCounterClockwise aria-hidden="true" /> Reset
        </button>
        <p className="small muted" aria-live="polite">
          Recorded run, real data · {props.siteName} on {props.target} · step{" "}
          {i} of {steps.length}
          {total > 0 ? ` · ${pass}/${total} checks passed so far` : ""}
        </p>
      </div>
      <ol
        ref={logRef}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region must be reachable by keyboard
        tabIndex={0}
        className="mt-6 h-[52svh] space-y-1 overflow-auto p-4 text-[var(--step-body)] max-md:h-auto max-md:max-h-[52svh] max-md:min-h-28"
        style={{ background: "var(--ink)", color: "var(--bg)" }}
        aria-label="Replay log"
      >
        {done.length === 0 && (
          <li className="small" style={{ color: "#d6d6cf" }}>
            Press &ldquo;Replay the run&rdquo; to watch {props.siteName}&apos;s
            published answers appear one check at a time, then each tuning
            generation, then the tuned answers. {steps.length} steps.
          </li>
        )}
        {done.map((s, k) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: steps are a fixed sequence
            key={k}
            className={`grid gap-2 py-1 md:grid-cols-12 ${s.kind === "gen" ? "mt-3 mb-3" : ""}`}
            style={
              s.kind === "gen"
                ? { background: "#2a2a27", padding: "10px" }
                : undefined
            }
          >
            <span className="md:col-span-8">
              <span
                aria-hidden="true"
                className="dot mr-2"
                style={{ background: s.ok ? "#7fe0a0" : "#ff8a7a" }}
              />
              {s.label}
            </span>
            <span
              className="small md:col-span-4"
              style={{ color: s.ok ? "#9fe8b8" : "#ffb3a8" }}
            >
              {s.detail}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
