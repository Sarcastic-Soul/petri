"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Mounts the open agentic web runtime (public/runtime/) into the page. It loads
 * Petri's manifest and network from this origin and runs in the visitor's browser
 * on the visitor's own key.
 */
export function Assistant() {
  const [status, setStatus] = useState(
    "Connecting the assistant… If this message stays, the assistant could not load. You can still use the rest of the site.",
  );
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const base = `${window.location.origin}/`;
        const url = `${base}runtime/index.js`;
        const { boot } = await import(
          /* webpackIgnore: true */ /* turbopackIgnore: true */ url
        );
        const booted = await boot("#agent-app", {
          originUrl: base,
          sandboxWorkerUrl: `${base}runtime/sandbox-worker.js`,
        });
        const engine = booted.engine;
        const needsKey =
          !engine.mockLLM &&
          !engine.publisherFundedLLM &&
          (!engine.byokKey || engine.byokKey === "demo");
        setStatus(
          needsKey
            ? "Petri's agent runs in your browser on your own AI key. Add one in AI model settings below; it stays in this browser."
            : "Assistant connected. It reads Petri's published results; it cannot run new tests.",
        );
      } catch (error) {
        console.error("Assistant startup failed", error);
        setStatus(
          "The assistant could not load. You can still use the rest of the site.",
        );
      }
    })();
  }, []);

  return (
    <section aria-labelledby="assistant-heading">
      <h2 id="assistant-heading" className="sr-only">
        Chat with Petri
      </h2>
      <output id="assistant-status" className="block max-w-[70ch]">
        {status}
      </output>
      <p className="small muted mt-2 max-w-[70ch]">
        Your messages and Petri's published results go to the AI provider you
        choose. Every action here only reads; nothing asks you to confirm.
      </p>
      <div id="agent-app" className="mt-6">
        <div data-ns-slot="header" />
        <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_260px]">
          <div data-ns-slot="chat" />
          <div data-ns-slot="agents" />
        </div>
        <div data-ns-slot="settings" />
      </div>
    </section>
  );
}
