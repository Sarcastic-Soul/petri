// Registers Petri's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// All five are reads: four over public data (data/bench.json), and check_site, which
// asks Petri's /api/check to read another site's public agent files. None changes
// anything, so none asks the visitor first.
import { PetriData } from "./petri-data.js";

/**
 * Describe Petri's read actions. The same definitions are shared with other agent
 * sites through bridge/bridge-actions.js.
 */
export class PetriActions {
  static definitions(extra = {}) {
    return [
      {
        name: "get_bench",
        description:
          "Read Petri's leaderboard: every site Petri has tested, with the pass rate of its published network on a small model (Granite 4.0 Micro, 3B) and on a large one, the tuned network's train and held-out scores, prompt tokens per turn before and after, and how many failures the output guards fix. Call it for any question about which sites were tested or how they compare.",
        effect: "read",
        inputSchema: {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
        execute: () => PetriData.bench(),
        ...extra,
      },
      {
        name: "get_site_report",
        description:
          "Read Petri's report for one tested site: its checks, baselines on each model with cost per 1,000 chats, every generation of the evolution run with what it fixed and broke, which checks still fail, and what the guards fix. Give the site's name or network URL. Returns ok false with the list of tested sites when Petri has no report.",
        effect: "read",
        inputSchema: {
          type: "object",
          additionalProperties: false,
          required: ["site"],
          properties: {
            site: {
              type: "string",
              minLength: 2,
              maxLength: 200,
              description:
                "Site name (such as Recalled?) or its network URL, as the visitor gave it.",
            },
          },
        },
        execute: (args) => PetriData.report(args.site),
        ...extra,
      },
      {
        name: "get_check",
        description:
          "Read one check on one tested site: the question, its kind and split, and the recorded answers of the published and the tuned network with why each passed or failed. Use a check id from website_get_site_report.",
        effect: "read",
        inputSchema: {
          type: "object",
          additionalProperties: false,
          required: ["site", "checkId"],
          properties: {
            site: {
              type: "string",
              minLength: 2,
              maxLength: 200,
              description: "Site name or network URL.",
            },
            checkId: {
              type: "string",
              minLength: 1,
              maxLength: 60,
              description: "Check id from website_get_site_report.",
            },
          },
        },
        execute: (args) => PetriData.check(args.site, args.checkId),
        ...extra,
      },
      {
        name: "get_method",
        description:
          "Read how Petri scores and tunes networks: deterministic checks, the train and held-out split, what mutations may change, and the measured noise. Call it before explaining how a score was made.",
        effect: "read",
        inputSchema: {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
        execute: () => PetriData.method(),
        ...extra,
      },
      {
        name: "check_site",
        description:
          "Check any open agentic website live, by reading its public agent files (agent-manifest.json, the network file, the actions module as text). Runs none of its code and calls no model. Returns its agents, page actions, partner sites, estimated prompt tokens per visitor message, and findings ranked high, medium or low, each with why and, where there is one, a fix to paste. Use it when the visitor gives a site address Petri has not tested, or asks whether a site is ready for small models.",
        effect: "read",
        inputSchema: {
          type: "object",
          additionalProperties: false,
          required: ["url"],
          properties: {
            url: {
              type: "string",
              minLength: 4,
              maxLength: 300,
              description:
                "The site's address, the page with its chat, or its .network.json link, as the visitor gave it.",
            },
          },
        },
        execute: (args) => PetriData.checkSite(args.url),
        ...extra,
      },
    ];
  }

  static registerActions(actions) {
    for (const d of PetriActions.definitions()) actions.register(d);
  }
}

export const registerActions = PetriActions.registerActions;
