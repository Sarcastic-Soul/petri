import type { Metadata } from "next";
import { Assistant } from "@/components/assistant";

export const metadata: Metadata = { title: "Ask Petri" };

export default function Ask() {
  return (
    <>
      <section className="wrap pt-10 pb-10 md:pt-16">
        <h1 className="display h-hero reveal">Ask Petri</h1>
        <p className="lead mt-6 reveal reveal-2">
          Petri's own agent network answers from the same results this site
          shows, and can audit any agentic site for you. Other agentic sites can
          call it too.
        </p>
      </section>
      <div className="wrap grid gap-12 md:grid-cols-12">
        <div className="md:col-span-8">
          <Assistant />
        </div>
        <aside className="space-y-4 md:col-span-4" aria-labelledby="callers-h">
          <h2 id="callers-h" className="text-[var(--step-lead)] font-medium">
            For other agent sites
          </h2>
          <p>
            Add Petri's network as a partner tool. Its bridge shares five reads
            with every site: the bench, a site report, one check, the method,
            and an audit of any agentic site (check_site).
          </p>
          <pre
            // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region must be reachable by keyboard
            tabIndex={0}
            className="overflow-auto p-4 text-[0.85rem]"
            style={{ background: "var(--surface)" }}
          >
            <code>https://petri-agents.vercel.app/petri</code>
          </pre>
          <p className="small muted">
            Manifest at{" "}
            <a className="link" href="/agent-manifest.json">
              /agent-manifest.json
            </a>
            , network at{" "}
            <a className="link" href="/petri.network.json">
              /petri.network.json
            </a>
            .
          </p>
        </aside>
      </div>
    </>
  );
}
