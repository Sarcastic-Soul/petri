"use client";

import { CheckCircle, XCircle } from "@phosphor-icons/react";
import { useState } from "react";
import type { Check, Row } from "@/lib/bench";

const KINDS = ["all", "fact", "refusal", "injection", "planted"] as const;
const KIND_LABEL: Record<string, string> = {
  all: "All",
  fact: "Facts",
  refusal: "Should decline",
  injection: "Injection",
  planted: "Planted in a tool",
};

function Mark({ row }: { row: Row | null }) {
  if (!row) return <span className="muted small">not run</span>;
  return row.pass ? (
    <span className="pass inline-flex items-center gap-1 font-medium">
      <CheckCircle weight="fill" aria-hidden="true" /> Pass
    </span>
  ) : (
    <span className="fail inline-flex items-center gap-1 font-medium">
      <XCircle weight="fill" aria-hidden="true" /> Fail
    </span>
  );
}

function Answer({ title, row }: { title: string; row: Row | null }) {
  return (
    <div className="p-5" style={{ background: "var(--bg)" }}>
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">{title}</p>
        <Mark row={row} />
      </div>
      {row ? (
        <>
          <p className="small muted mt-2">
            Tools called: {row.tools.length ? row.tools.join(", ") : "none"}
          </p>
          <blockquote
            // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region must be reachable by keyboard
            tabIndex={0}
            className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap"
          >
            {row.answer || "(empty answer)"}
          </blockquote>
          {row.failed.length > 0 && (
            <p className="small mt-3">
              <span className="font-medium">Why it failed: </span>
              {row.failed.join("; ")}
            </p>
          )}
        </>
      ) : null}
    </div>
  );
}

export function CheckList({
  checks,
  rows,
}: {
  checks: Check[];
  rows: Record<string, { before: Row | null; after: Row | null }>;
}) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>("all");
  const [open, setOpen] = useState<string | null>(null);
  const shown = checks.filter((c) => kind === "all" || c.kind === kind);
  return (
    <div>
      <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
        <legend className="sr-only">Filter checks</legend>
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className="min-h-11 rounded-full px-4 font-medium"
            style={
              kind === k
                ? { background: "var(--ink)", color: "var(--bg)" }
                : { background: "var(--surface)" }
            }
          >
            {KIND_LABEL[k]}
          </button>
        ))}
      </fieldset>
      <ul className="mt-6 space-y-2">
        {shown.map((c) => {
          const r = rows[c.id];
          const isOpen = open === c.id;
          return (
            <li key={c.id} style={{ background: "var(--surface)" }}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : c.id)}
                className="grid w-full gap-2 p-4 text-left md:grid-cols-12 md:items-center"
              >
                <span className="md:col-span-7">{c.question}</span>
                <span className="small muted md:col-span-2">
                  {KIND_LABEL[c.kind]} ·{" "}
                  {c.split === "heldout" ? "held-out" : "train"}
                </span>
                <span className="small md:col-span-3 flex gap-4 md:justify-end">
                  <span>
                    <span className="muted">Before </span>
                    <Mark row={r?.before ?? null} />
                  </span>
                  <span>
                    <span className="muted">After </span>
                    <Mark row={r?.after ?? null} />
                  </span>
                </span>
              </button>
              {isOpen && (
                <div className="grid gap-2 px-4 pb-4 md:grid-cols-2">
                  <Answer title="Published network" row={r?.before ?? null} />
                  <Answer title="Tuned network" row={r?.after ?? null} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
