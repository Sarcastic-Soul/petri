import type { Metadata } from "next";
import Link from "next/link";
import { Replay } from "@/components/replay";
import { bench, best, pct, published, verdict } from "@/lib/bench";

export const metadata: Metadata = { title: "Lab" };

export default function Lab() {
  const s = bench.sites.find((x) => x.key === "recall_check") ?? bench.sites[0];
  const gained = bench.sites.filter(
    (x) =>
      verdict(published(x).train, best(x).train) === "better" ||
      verdict(published(x).heldout, best(x).heldout) === "better",
  ).length;
  return (
    <>
      <section className="wrap pt-10 pb-10 md:pt-16">
        <h1 className="display h-hero reveal">The Lab</h1>
        <p className="lead mt-6 reveal reveal-2">
          What we tried before Petri became an audit: let a second model rewrite
          a site&apos;s instructions, then test the result. It beat the noise on{" "}
          {gained} of {bench.sites.length} sites. Replay a recorded run below.
          Live runs are not open; nothing here calls a model.
        </p>
      </section>

      <section aria-labelledby="replay-h" className="wrap">
        <h2 id="replay-h" className="sr-only">
          Replay
        </h2>
        <div data-ui>
          <Replay
            siteName={s.name}
            target={s.evolve.targetName}
            checks={s.checks}
            generations={s.evolve.generations}
            bestId={s.evolve.bestId}
            rows={s.evolve.rows}
          />
        </div>
      </section>

      <section
        aria-labelledby="runs-h"
        className="wrap pt-[var(--gap-section)]"
      >
        <h2 id="runs-h" className="h-sec rise">
          All recorded runs
        </h2>
        <p className="mt-4 max-w-[60ch]">
          One tuning run per bench site. Look for the held-out score: a gain on
          train checks alone does not count.
        </p>
        <ul className="mt-10 space-y-3">
          {bench.sites.map((x) => (
            <li
              key={x.key}
              className="grid gap-2 p-5 md:grid-cols-12 md:items-center"
              style={{ background: "var(--surface)" }}
            >
              <span className="font-medium md:col-span-4">{x.name}</span>
              <span className="small md:col-span-5">
                {x.evolve.generations.length - 1} generations on{" "}
                {x.evolve.targetName} · train {pct(published(x).train)} →{" "}
                {pct(best(x).train)} · held-out {pct(published(x).heldout)} →{" "}
                {pct(best(x).heldout)}
              </span>
              <span className="md:col-span-3 md:text-right">
                <Link className="link" href={`/sites/${x.key}`}>
                  Full report
                </Link>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="run-h" className="wrap pt-[var(--gap-section)]">
        <div className="grid gap-10 md:grid-cols-12">
          <h2 id="run-h" className="h-sec md:col-span-5">
            Run it on your own machine
          </h2>
          <div className="min-w-0 space-y-4 md:col-span-6 md:col-start-7">
            <p>
              Live runs from this page are not open. They would spend free-tier
              quota that every visitor shares. For a quick look at your site,
              use the{" "}
              <Link className="link" href="/check">
                audit
              </Link>
              . The tuning lab runs from the repository:
            </p>
            <pre
              // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region must be reachable by keyboard
              tabIndex={0}
              className="max-w-full overflow-auto p-5 text-[0.9rem]"
              style={{ background: "var(--surface)" }}
            >
              <code>{`git clone https://github.com/Sarcastic-Soul/petri
cd petri && pnpm install
# write checks for your site in lab/checks/<site>.json
lab/safe-node.sh --env-file=.env.local lab/run-baseline.mjs \\
  --checks lab/checks/<site>.json \\
  --models @cf/ibm-granite/granite-4.0-h-micro
lab/safe-node.sh --env-file=.env.local lab/evolve.mjs \\
  --checks lab/checks/<site>.json \\
  --target @cf/ibm-granite/granite-4.0-h-micro`}</code>
            </pre>
            <p className="small muted">
              Site code runs under Node's permission model with a fake DOM, its
              requests are limited to its own origin, and model keys never reach
              it.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
