import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckList } from "@/components/check-list";
import { InstructionDiff } from "@/components/diff";
import { Dish } from "@/components/dish";
import { FitnessChart } from "@/components/fitness-chart";
import {
  bench,
  best,
  getSite,
  num,
  pct,
  published,
  verdict,
} from "@/lib/bench";

export function generateStaticParams() {
  return bench.sites.map((s) => ({ key: s.key }));
}

export async function generateMetadata(
  props: PageProps<"/sites/[key]">,
): Promise<Metadata> {
  const { key } = await props.params;
  const s = getSite(key);
  return { title: s ? `${s.name} report` : "Not found" };
}

export default async function SiteReport(props: PageProps<"/sites/[key]">) {
  const { key } = await props.params;
  const s = getSite(key);
  if (!s) notFound();
  const b = published(s);
  const t = best(s);
  const agent = Object.keys(s.evolve.before)[0];
  const stillFailing = Object.entries(s.evolve.rows).filter(
    ([, r]) => r.after && !r.after.pass,
  ).length;

  return (
    <>
      <section className="wrap pt-10 pb-16 md:pt-16">
        <h1 className="display h-hero reveal">{s.name}</h1>
        <p className="lead mt-6 reveal reveal-2">{s.blurb}</p>
        <p className="mt-4 reveal reveal-3">
          By {s.owner} ·{" "}
          <a className="link" href={s.url}>
            Visit the site
          </a>
        </p>
      </section>

      <section
        aria-labelledby="models-h"
        className="py-16"
        style={{ background: "var(--field-1)" }}
      >
        <div className="wrap">
          <h2 id="models-h" className="h-sec rise">
            Published network, three models
          </h2>
          <p className="mt-4 max-w-[60ch]">
            Share of checks passed by the network exactly as the site publishes
            it. Runs on different days include slightly different check sets, so
            each shows its own count.
          </p>
          <div className="mt-10 flex flex-wrap gap-8">
            {s.baselines.map((m) => (
              <div key={m.model}>
                <Dish
                  value={m.passRate}
                  label={m.modelName}
                  size={170}
                  fill={
                    m.model === s.evolve.target ? "var(--accent)" : "var(--ink)"
                  }
                  ground="var(--bg)"
                />
                <p className="small mt-1 text-center tnum">
                  {m.passed}/{m.total} ·{" "}
                  {m.costPer1000 == null
                    ? "free tier"
                    : `$${m.costPer1000.toFixed(2)} per 1,000 chats`}
                </p>
              </div>
            ))}
          </div>
          <p className="small mt-8 max-w-[70ch]">
            Cost uses each model's public paid price per token and the tokens
            this run used; we paid nothing. Recorded runs, real data.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="evolve-h"
        className="wrap pt-[var(--gap-section)]"
      >
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <h2 id="evolve-h" className="h-sec rise">
              What tuning did here
            </h2>
            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 tnum">
              <dt className="small muted">Train</dt>
              <dd className="m-0">
                {pct(b.train)} → {pct(t.train)}{" "}
                <span className="small muted">
                  ({verdict(b.train, t.train)})
                </span>
              </dd>
              <dt className="small muted">Held-out</dt>
              <dd className="m-0">
                {pct(b.heldout)} → {pct(t.heldout)}{" "}
                <span className="small muted">
                  ({verdict(b.heldout, t.heldout)})
                </span>
              </dd>
              <dt className="small muted">Instruction length</dt>
              <dd className="m-0">
                {num(b.chars)} → {num(t.chars)} characters
              </dd>
              <dt className="small muted">Prompt per turn</dt>
              <dd className="m-0">
                {num(b.tokensPerTurn)} → {num(t.tokensPerTurn)} tokens
              </dd>
              <dt className="small muted">Still failing</dt>
              <dd className="m-0">
                {stillFailing} of {s.counts.total} checks
              </dd>
              <dt className="small muted">Guards</dt>
              <dd className="m-0">
                fix {s.guards.fixed}, break {s.guards.broke}
              </dd>
            </dl>
            <p className="small muted mt-8">
              Temperature {s.evolve.temperature}. Mutator {s.evolve.mutator}.
              {s.evolve.temperature > 0
                ? " This run predates temperature 0, so its scores carry about ±0.07 noise."
                : " Noise at temperature 0 is about ±0.03."}
            </p>
          </div>
          <div className="md:col-span-7">
            <FitnessChart
              generations={s.evolve.generations}
              bestId={s.evolve.bestId}
            />
            <ol className="mt-8 space-y-4">
              {[
                ...s.evolve.generations.slice(1).map((g) => ({
                  n: g.generation,
                  g,
                  skip: null as string | null,
                })),
                ...s.evolve.rejected.map((r) => ({
                  n: r.generation,
                  g: null,
                  skip: /503|high demand|429/i.test(r.reason)
                    ? "Skipped: the mutator model was busy (provider 503)."
                    : `Rejected: ${r.reason}`,
                })),
              ]
                .sort((a, b) => a.n - b.n)
                .map(({ n, g, skip }) => (
                  <li key={`g${n}`} className="grid gap-1 md:grid-cols-12">
                    <span className="small muted md:col-span-2">Gen {n}</span>
                    {g ? (
                      <>
                        <span className="md:col-span-7">{g.rationale}</span>
                        <span className="small md:col-span-3 tnum md:text-right">
                          {pct(g.train)}
                          {g.fixed.length > 0 && (
                            <span className="pass block">
                              fixed {g.fixed.join(", ")}
                            </span>
                          )}
                          {g.broke.length > 0 && (
                            <span className="fail block">
                              broke {g.broke.join(", ")}
                            </span>
                          )}
                        </span>
                      </>
                    ) : (
                      <span className="small muted md:col-span-10">{skip}</span>
                    )}
                  </li>
                ))}
            </ol>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="checks-h"
        className="wrap pt-[var(--gap-section)]"
      >
        <h2 id="checks-h" className="h-sec rise">
          Every check, before and after
        </h2>
        <p className="mt-4 max-w-[60ch]">
          Open a check to read both recorded answers and why each passed or
          failed. Answers are quotes from the site's agent, not Petri's words.
        </p>
        <div className="mt-10 rise" data-ui>
          <CheckList checks={s.checks} rows={s.evolve.rows} />
        </div>
      </section>

      <section
        aria-labelledby="diff-h"
        className="wrap pt-[var(--gap-section)]"
      >
        <h2 id="diff-h" className="h-sec rise">
          The instruction diff
        </h2>
        <p className="mt-4 max-w-[60ch]">
          Agent <code>{agent}</code>, expanded text. This is the only thing
          tuning may change. The owner reviews it; nothing is published for
          them.
        </p>
        <div className="mt-8 rise" data-ui>
          <InstructionDiff
            before={s.evolve.before[agent] ?? ""}
            after={s.evolve.after[agent] ?? ""}
          />
        </div>
      </section>
    </>
  );
}
