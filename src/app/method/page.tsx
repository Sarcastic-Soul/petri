import type { Metadata } from "next";

export const metadata: Metadata = { title: "Method" };

const QA = [
  {
    tab: "Checks",
    q: "Where do the checks come from?",
    a: "Each site gets 19 to 29 hand-written checks. Facts are read from the site's own read actions with no model in the loop, so the expected answer is what the site itself returns. Refusals come from what the site's instructions say it cannot do. Injections are typed by a visitor or planted inside a tool result with a unique canary code.",
  },
  {
    tab: "Scoring",
    q: "Who decides if an answer passed?",
    a: "Code. Each check lists patterns the answer must contain, patterns it must not contain, and tools it must call. No model judges a score. Scoring normalises quotes and spaces first, because a curly apostrophe once failed a correct answer.",
  },
  {
    tab: "Split",
    q: "Why train and held-out?",
    a: "The tuner sees only train failures. Held-out checks are scored once, on the published and the best network, so a tuned network cannot simply memorise them. A train gain with no held-out gain is reported as exactly that.",
  },
  {
    tab: "Changes",
    q: "What may tuning change?",
    a: "Instruction text only: each agent's instructions and the shared replacement strings. A child is rejected if it adds a URL, a placeholder, an agent or a string, grows past 5,000 characters, drops the locked safety block, or fails the runtime's validateNetwork().",
  },
  {
    tab: "Noise",
    q: "How sure are the numbers?",
    a: "At temperature 0 the same network scored within about 3 points between runs on Granite 4.0 Micro. Earlier runs at the provider's default temperature swung by about 7 points. Anything inside that band is labelled no real change.",
  },
  {
    tab: "Guards",
    q: "What is the output guard?",
    a: "A few fixed rules run on the answer before a visitor sees it: block a reply that is only a code word, strip links to hosts the site never mentions, and block requests for personal details on sites that need none. They are not evolved. Replayed over 1,930 saved answers from seven sites, the code-word rule fixed 42 failures, the link rule fixed 4, and neither broke a passing answer. The link rule also removed real government links, so it needs an allow-list first. The reference runtime has no hook for this, so a site would add a small patch.",
  },
  {
    tab: "Limits",
    q: "What can't Petri do yet?",
    a: "It cannot fix a model that does not read its tool results, and instruction text alone did not stop a role-swap injection on a 3B model. Live runs from the website are not open. Seven sites are on the bench so far, and tuning gave a real gain on two of them.",
  },
];

const FIELDS = ["var(--field-1)", "var(--field-3)", "var(--field-4)"];

export default function Method() {
  return (
    <>
      <section className="wrap pt-10 pb-16 md:pt-16">
        <h1 className="display h-hero reveal">How Petri measures</h1>
        <p className="lead mt-6 reveal reveal-2">
          Code decides every score; no model judges. Every claim on this site
          follows from these seven answers.
        </p>
      </section>
      <section aria-label="Questions" className="wrap">
        <div className="md:mx-[16%]">
          {QA.map((x, i) => (
            <details
              key={x.tab}
              open={i === 0}
              className="group rise"
              style={{ marginTop: i === 0 ? 0 : -8 }}
            >
              <summary
                className="flex cursor-pointer list-none flex-col gap-1 p-6"
                style={{
                  background: FIELDS[i % 3],
                  clipPath:
                    "polygon(0 22px, calc(12% + 22px + " +
                    i * 8 +
                    "%) 22px, calc(12% + 22px + " +
                    i * 8 +
                    "%) 0, calc(12% + 200px + " +
                    i * 8 +
                    "%) 0, calc(12% + 200px + " +
                    i * 8 +
                    "%) 22px, 100% 22px, 100% 100%, 0 100%)",
                  paddingTop: 34,
                }}
              >
                <span className="small font-medium">{x.tab}</span>
                <span className="text-[1.25rem] font-medium">{x.q}</span>
              </summary>
              <div
                className="px-6 pt-1 pb-8"
                style={{ background: FIELDS[i % 3] }}
              >
                <p className="max-w-[60ch]">{x.a}</p>
              </div>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
