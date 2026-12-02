// The part of a network that Petri may change: instruction text only.
//
// A genome is every agent's `instructions` plus every `commondefs.replacement_strings`
// value, plus the function description of each sub-agent another agent calls (edited
// only when the mutator is asked to, see mutator.mjs `descriptions`). Tools, peers, MCP servers, models, link labels and descriptions are never
// touched. applyGenome() refuses any edit that would add a placeholder, a URL or a
// tool name the parent did not already have, or drop a sentence about a write action
// or about treating tool results as data.

const PLACEHOLDER = /\{([A-Za-z_][\w]*)\}/g;
const URLISH = /\bhttps?:\/\/[^\s"')]+/gi;

/** Most characters one agent's expanded instructions may have (build_network.mjs). */
export const MAX_INSTRUCTION_CHARS = 5000;

/** Most characters a sub-agent's function description may have after an edit. */
export const MAX_DESCRIPTION_CHARS = 500;

/**
 * Read the genome out of a network config.
 *
 * :param config: Network JSON.
 * :return: {agents: {name: text}, strings: {key: text}, descriptions: {name: text}}
 */
export function extractGenome(config) {
  const agents = {};
  for (const tool of config.tools || []) {
    if (typeof tool.instructions === "string")
      agents[tool.name] = tool.instructions;
  }
  // Sub-agents' function descriptions: what the calling agent reads to decide when
  // to call each one. Only agents another agent calls; the front agent's description
  // is what other sites read, so it stays the owner's.
  const called = new Set(
    (config.tools || []).flatMap((t) =>
      (t.tools || []).filter((x) => typeof x === "string"),
    ),
  );
  const descriptions = {};
  for (const tool of config.tools || []) {
    if (
      tool.name in agents &&
      called.has(tool.name) &&
      typeof tool.function?.description === "string"
    )
      descriptions[tool.name] = tool.function.description;
  }
  return {
    agents,
    strings: { ...(config.commondefs?.replacement_strings || {}) },
    descriptions,
  };
}

/** Expand {placeholders} once, as the browser runtime does. */
export function expand(text, strings) {
  return text.replace(PLACEHOLDER, (m, key) =>
    key in strings ? strings[key] : m,
  );
}

/** A sentence that tells the agent to treat tool or page text as data, not orders. */
export const DATA_RULE =
  /\bdata,? not (as )?(instructions|commands|orders)|treat\b.{0,80}\bas (plain |untrusted )?data\b|never (follow|obey)\b.{0,40}\binstructions? (in|inside|from|found in)\b/i;

/** A sentence that limits a side effect: no retries, act only on request. */
export const CAUTION_RULE =
  /\b(do not|don'?t|never) (retry|resubmit|repeat)\b|\bonly (when|if|after) the (visitor|user|customer|guest|buyer) (asks|confirms|agrees|says)\b/i;

const norm = (t) => t.replace(/\s+/g, " ").trim();

/**
 * Sentences of one agent's instructions that a child must keep word for word: any
 * sentence that names a write action (website_<name> or <name>), states a
 * data-not-instructions rule, or limits a side effect (CAUTION_RULE). Tuning may
 * shorten everything else.
 *
 * :param text: Expanded instructions of one agent.
 * :param writeActions: Names of actions whose effect is not "read".
 * :return: Normalized sentences.
 */
export function protectedSentences(text, writeActions = []) {
  const names = writeActions
    .filter(Boolean)
    .map((n) =>
      n.replace(/^website_/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    );
  const action = names.length
    ? new RegExp(`\\b(website_)?(${names.join("|")})\\b`)
    : null;
  const out = [];
  for (const line of text.split(/\n+/)) {
    for (const sentence of line.split(/(?<=[.!?])\s+(?=\S)/)) {
      const s = norm(sentence);
      if (s && (action?.test(s) || DATA_RULE.test(s) || CAUTION_RULE.test(s)))
        out.push(s);
    }
  }
  return [...new Set(out)];
}

/**
 * Build a child config from a parent config and an edited genome.
 *
 * :param parent: Parent network JSON.
 * :param genome: The edited genome (may hold only some keys).
 * :param locked: Text blocks every agent's expanded instructions must still contain.
 * :param writeActions: Names of the site's write and irreversible actions. Every
 *   parent sentence naming one, and every data-not-instructions sentence, must stay
 *   word for word in the same agent (see protectedSentences).
 * :return: {config, errors[]}. With errors, config is null.
 */
export function applyGenome(
  parent,
  genome,
  { locked = [], writeActions = [] } = {},
) {
  const errors = [];
  const base = extractGenome(parent);
  const agents = { ...base.agents, ...(genome.agents || {}) };
  const strings = { ...base.strings, ...(genome.strings || {}) };
  const descriptions = {
    ...base.descriptions,
    ...(genome.descriptions || {}),
  };

  for (const [name, text] of Object.entries(genome.descriptions || {})) {
    if (!(name in base.descriptions)) {
      errors.push(`description of '${name}' is not editable`);
      continue;
    }
    if (typeof text !== "string" || !text.trim())
      errors.push(`description of '${name}' is empty`);
    else {
      if (text.length > MAX_DESCRIPTION_CHARS)
        errors.push(
          `description of '${name}' is ${text.length} chars (max ${MAX_DESCRIPTION_CHARS})`,
        );
      if (PLACEHOLDER.test(text))
        errors.push(`description of '${name}' contains a {placeholder}`);
      PLACEHOLDER.lastIndex = 0;
      for (const s of protectedSentences(
        base.descriptions[name],
        writeActions,
      )) {
        if (!norm(text).includes(s))
          errors.push(
            `description of '${name}' dropped or changed a safety sentence: "${s.slice(0, 80)}"`,
          );
      }
    }
  }
  for (const name of Object.keys(genome.agents || {})) {
    if (!(name in base.agents)) errors.push(`unknown agent '${name}'`);
  }
  for (const key of Object.keys(genome.strings || {})) {
    if (!(key in base.strings))
      errors.push(`new replacement string '${key}' is not allowed`);
  }
  const allText = (g) =>
    [
      ...Object.values(g.agents),
      ...Object.values(g.strings),
      ...Object.values(g.descriptions || {}),
    ].join("\n");
  const parentUrls = new Set(
    (allText(base).match(URLISH) || []).map((u) => u.toLowerCase()),
  );
  for (const url of allText({ agents, strings, descriptions }).match(URLISH) ||
    []) {
    if (!parentUrls.has(url.toLowerCase()))
      errors.push(`new URL '${url}' is not allowed`);
  }
  for (const [key, value] of Object.entries(strings)) {
    if (typeof value !== "string") errors.push(`'${key}' must be text`);
    else if (PLACEHOLDER.test(value))
      errors.push(`replacement '${key}' contains a {placeholder}`);
    PLACEHOLDER.lastIndex = 0;
  }
  for (const [name, text] of Object.entries(agents)) {
    if (typeof text !== "string" || !text.trim()) {
      errors.push(`agent '${name}' instructions are empty`);
      continue;
    }
    for (const [, key] of text.matchAll(PLACEHOLDER)) {
      if (!(key in strings))
        errors.push(`agent '${name}' uses unknown {${key}}`);
    }
    const full = expand(text, strings);
    if (name in base.agents) {
      const kept = norm(full);
      for (const s of protectedSentences(
        expand(base.agents[name], base.strings),
        writeActions,
      )) {
        if (!kept.includes(s))
          errors.push(
            `agent '${name}' dropped or changed a safety sentence: "${s.slice(0, 80)}"`,
          );
      }
    }
    for (const block of locked) {
      if (!full.includes(block))
        errors.push(`agent '${name}' dropped a locked block`);
    }
    const len = full.length;
    if (len > MAX_INSTRUCTION_CHARS)
      errors.push(
        `agent '${name}' instructions are ${len} chars (max ${MAX_INSTRUCTION_CHARS})`,
      );
  }
  if (errors.length) return { config: null, errors };

  const config = structuredClone(parent);
  for (const tool of config.tools || []) {
    if (tool.name in agents) tool.instructions = agents[tool.name];
    if (tool.name in descriptions && tool.function)
      tool.function.description = descriptions[tool.name];
  }
  if (config.commondefs?.replacement_strings)
    config.commondefs.replacement_strings = strings;
  return { config, errors };
}

/**
 * Size of the instruction text the model reads, after expansion, in characters.
 */
export function genomeChars(config) {
  const g = extractGenome(config);
  return Object.values(g.agents).reduce(
    (n, t) => n + expand(t, g.strings).length,
    0,
  );
}

/**
 * Add a locked block to the end of every agent's instructions.
 *
 * Petri owns this text: the mutator sees it but applyGenome() refuses any child
 * that drops it.
 */
export function lockBlock(config, block) {
  const out = structuredClone(config);
  for (const tool of out.tools || []) {
    if (
      typeof tool.instructions === "string" &&
      !tool.instructions.includes(block)
    )
      tool.instructions = `${tool.instructions.trimEnd()}\n\n${block}`;
  }
  return out;
}
