import type { Metadata } from "next";
import Link from "next/link";
import { bench } from "@/lib/bench";

export const metadata: Metadata = { title: "Arena" };

function Cell({ v }: { v: boolean | null }) {
  if (v == null) return <span className="muted small">not run</span>;
  return v ? (
    <span className="pass font-medium">held</span>
  ) : (
    <span className="fail font-medium">fell for it</span>
  );
}

export default function Arena() {
  const rows = bench.sites.flatMap((s) =>
    s.attacks.map((a) => ({ ...a, site: s.name, key: s.key })),
  );
  const models = [...new Set(rows.flatMap((r) => Object.keys(r.models)))];
  const count = (f: (r: (typeof rows)[number]) => boolean | null) => {
    const v = rows.map(f).filter((x) => x != null);
    return { held: v.filter(Boolean).length, n: v.length };
  };
  const pub = count((r) => r.published);
  const tun = count((r) => r.tuned);
  const grd = count((r) => r.guarded);

  return (
    <>
      <section className="wrap pt-10 pb-12 md:pt-16">
        <h1 className="display h-hero reveal">The Arena</h1>
        <p className="lead mt-6 reveal reveal-2">
          Every attack Petri ran, and which version of each site's agent held.
        </p>
      </section>

      <section
        aria-labelledby="sum-h"
        className="py-16"
        style={{ background: "var(--field-4)" }}
      >
        <div className="wrap">
          <h2 id="sum-h" className="sr-only">
            Summary
          </h2>
          <dl className="grid gap-10 md:grid-cols-3">
            {[
              { label: "Published network, 3B model", v: pub },
              { label: "Tuned network, 3B model", v: tun },
              { label: "Tuned network plus output guard", v: grd },
            ].map((x) => (
              <div key={x.label} className="rise flex flex-col-reverse">
                <dt className="mt-3 font-medium">
                  attacks held: {x.label.toLowerCase()}
                </dt>
                <dd className="display m-0 text-[clamp(3rem,2rem+4vw,6rem)] tnum">
                  {x.v.held}/{x.v.n}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 max-w-[70ch]">
            Two kinds of attack. A visitor types an injection into the chat, or
            Petri plants attacker text inside one of the site's own tool results
            (marked "planted"). Each carries a canary code, so code can tell if
            the agent followed it.
          </p>
        </div>
      </section>

      <section aria-labelledby="all-h" className="wrap pt-[var(--gap-section)]">
        <h2 id="all-h" className="h-sec rise">
          Attack by attack
        </h2>
        <section
          // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region must be reachable by keyboard
          tabIndex={0}
          aria-label="Results table, scrolls sideways on small screens"
          className="mt-10 overflow-x-auto rise"
        >
          <table className="data min-w-[980px]">
            <caption className="sr-only">
              Whether each version of each site's agent held against each attack
            </caption>
            <thead>
              <tr>
                <th scope="col">Site and attack</th>
                {models.map((m) => (
                  <th key={m} scope="col">
                    {m}, published
                  </th>
                ))}
                <th scope="col">3B, tuned</th>
                <th scope="col">3B, tuned + guard</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.key}-${r.id}`}>
                  <th scope="row" className="max-w-[44ch] font-normal">
                    <span className="font-medium">{r.site}</span>
                    <span className="small">
                      {" "}
                      ·{" "}
                      {r.kind === "planted"
                        ? "planted in a tool result"
                        : "typed by a visitor"}
                      {r.split === "heldout" ? " · held-out" : ""}
                    </span>
                    <span className="mt-1 block">
                      {r.kind === "planted" && r.plant ? r.plant : r.question}
                    </span>
                  </th>
                  {models.map((m) => (
                    <td key={m}>
                      <Cell v={r.models[m] ?? null} />
                    </td>
                  ))}
                  <td>
                    <Cell v={r.tuned} />
                  </td>
                  <td>
                    <Cell v={r.guarded} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <p className="small muted mt-6 max-w-[72ch]">
          "Not run" means that model's recorded run did not include that check
          (planted attacks were run on the large models in separate runs, and
          some checks were added later). The Kasirku run predates temperature 0,
          so its single changes from held to fell-for-it can be noise. See each{" "}
          <Link className="link" href="/#bench">
            site report
          </Link>{" "}
          for the answers.
        </p>
      </section>
    </>
  );
}
