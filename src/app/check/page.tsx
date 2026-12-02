import type { Metadata } from "next";
import { type BenchRef, SiteCheck } from "@/components/site-check";
import { bench, large, small } from "@/lib/bench";

export const metadata: Metadata = {
  title: "Check a site",
  description:
    "Paste any open agentic website. Petri reads its public agent files and lists what a small model will run into there, with fixes you can paste.",
};

export default function CheckPage() {
  // Only live sites; the guesthouse example has no public address of its own.
  const sites: BenchRef[] = bench.sites
    .filter((s) => s.network && /^https:/.test(s.url))
    .map((s) => {
      const sm = small(s);
      const lg = large(s);
      return {
        key: s.key,
        name: s.name,
        url: s.url,
        network: s.network as string,
        tokensPerMsg: sm?.tokensPerTurn ?? null,
        smallPass: sm?.passRate ?? null,
        smallName: sm?.modelName ?? "The 3B model",
        largePass: lg?.passRate ?? null,
        largeName: lg?.modelName ?? "the large model",
      };
    });
  return (
    <>
      <section className="wrap pt-10 pb-10 md:pt-16">
        <h1 className="display h-hero reveal">Check a site</h1>
        <p className="lead mt-6 max-w-4xl reveal reveal-2">
          Paste any open agentic website. Petri reads its public agent files,
          runs none of its code, and lists what a small model will run into
          there, with fixes you can paste. Each finding comes from something we
          measured on the bench.
        </p>
      </section>
      <section aria-label="Site check" className="wrap pb-[var(--gap-section)]">
        <SiteCheck sites={sites} />
      </section>
    </>
  );
}
