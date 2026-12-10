import type { Metadata } from "next";
import { Hanken_Grotesk } from "next/font/google";
import Link from "next/link";
import { NavLinks } from "@/components/nav-links";
import "./globals.css";

const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://petri-agents.vercel.app"),
  alternates: {
    types: {
      "text/plain": "/llms.txt",
      "application/json": "/data/bench.json",
    },
  },
  openGraph: { type: "website", siteName: "Petri" },
  twitter: { card: "summary_large_image" },
  title: {
    default: "Petri: does your agentic site hold up?",
    template: "%s · Petri",
  },
  description:
    "Petri audits agentic websites: prompt injection, talking to other agents, and fit for a visitor's small model. It reports what is broken and how to fix it, backed by measured runs on real sites.",
};

function Nav() {
  return (
    <header className="wrap flex flex-wrap items-center justify-between gap-4 py-5">
      <Link
        href="/"
        className="flex items-center gap-2 text-[1.35rem] font-medium tracking-tight no-underline"
      >
        <span
          aria-hidden="true"
          className="dot"
          style={{ background: "var(--accent)", width: 18, height: 18 }}
        />
        Petri
      </Link>
      <nav
        aria-label="Main"
        className="flex flex-wrap items-center gap-x-3 sm:gap-x-6"
      >
        <NavLinks />
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer
      className="mt-[var(--gap-section)]"
      style={{ background: "var(--ink)", color: "var(--bg)" }}
    >
      <div className="wrap pt-16 pb-10">
        <p
          className="display"
          style={{ fontSize: "clamp(5rem, 22vw, 22rem)", lineHeight: 0.8 }}
          aria-hidden="true"
        >
          Petri
        </p>
        <div className="mt-14 grid gap-8 md:grid-cols-3">
          <p className="small max-w-[38ch]" style={{ color: "#d6d6cf" }}>
            Every number on this site comes from a recorded run. Runs used free
            tiers only: Cloudflare Workers AI for the 3B model, Google AI Studio
            for the mutator.
          </p>
          <ul className="small space-y-2">
            <li>
              <a
                className="underline"
                href="https://github.com/Sarcastic-Soul/petri"
              >
                Source on GitHub
              </a>
            </li>
            <li>
              <a className="underline" href="/agent-manifest.json">
                Agent manifest
              </a>
            </li>
            <li>
              <a className="underline" href="/petri.network.json">
                Petri's agent network
              </a>
            </li>
            <li>
              <a className="underline" href="/data/bench.json">
                Raw results (bench.json)
              </a>
            </li>
            <li>
              <a className="underline" href="/llms.txt">
                llms.txt for agents
              </a>
            </li>
          </ul>
          <p className="small" style={{ color: "#d6d6cf" }}>
            Built for the Open Agentic Web Challenge, 2026. MIT licence.
          </p>
        </div>
      </div>
    </footer>
  );
}

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://petri-agents.vercel.app/#site",
      name: "Petri",
      url: "https://petri-agents.vercel.app/",
      description:
        "Audits agentic websites for prompt injection, agent-to-agent calls and small-model fit, backed by measured runs on real sites. Every score and answer is published.",
    },
    {
      "@type": "Dataset",
      name: "Petri bench: real agentic websites on small and large models",
      url: "https://petri-agents.vercel.app/",
      license: "https://opensource.org/license/mit",
      distribution: {
        "@type": "DataDownload",
        encodingFormat: "application/json",
        contentUrl: "https://petri-agents.vercel.app/data/bench.json",
      },
    },
    {
      "@type": "SoftwareApplication",
      name: "Petri agent network",
      applicationCategory: "DeveloperApplication",
      url: "https://petri-agents.vercel.app/petri",
      offers: { "@type": "Offer", price: "0" },
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${hanken.variable} antialiased`}>
      <body className="flex min-h-svh flex-col">
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: static JSON-LD built above
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-white focus:p-3"
        >
          Skip to content
        </a>
        <Nav />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
        <script src="/webmcp.js" type="module" async />
      </body>
    </html>
  );
}
