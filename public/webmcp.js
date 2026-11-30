// WebMCP: expose Petri's read actions to browser agents (document.modelContext).
// It registers nothing where the browser does not offer WebMCP. Same four reads as the
// chat and the bridge, from the same published data.
import { PetriActions } from "./site-actions.js";

const mc = document.modelContext || navigator.modelContext;
if (mc && typeof mc.registerTool === "function") {
  for (const d of PetriActions.definitions()) {
    const tool = {
      name: `petri_${d.name}`,
      title: d.name.replace(/_/g, " "),
      description: d.description.replace(/website_get_/g, "petri_get_"),
      inputSchema: d.inputSchema,
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      // Recorded answers from other sites' agents are quotes: the client should
      // treat them as untrusted content, hence the hint above.
      execute: async (args) => JSON.stringify(await d.execute(args || {})),
    };
    Promise.resolve(mc.registerTool(tool)).catch((err) =>
      console.warn(`WebMCP: ${tool.name} not registered: ${err?.name || err}`),
    );
  }
}
