// The part of a network that Petri may change: instruction text only.
//
// A genome is every agent's `instructions` plus every `commondefs.replacement_strings`
// value. Tools, peers, MCP servers, models, link labels and descriptions are never
// touched. applyGenome() refuses any edit that would add a placeholder, a URL or a
// tool name the parent did not already have.

const PLACEHOLDER = /\{([A-Za-z_][\w]*)\}/g;
const URLISH = /\bhttps?:\/\/[^\s"')]+/gi;

/** Most characters one agent's expanded instructions may have (build_network.mjs). */
export const MAX_INSTRUCTION_CHARS = 5000;

/**
 * Read the genome out of a network config.
 *
 * :param config: Network JSON.
 * :return: {agents: {name: text}, strings: {key: text}}
 */
export function extractGenome(config) {
  const agents = {};
  for (const tool of config.tools || []) {
    if (typeof tool.instructions === "string")
      agents[tool.name] = tool.instructions;
  }
  return {
    agents,
    strings: { ...(config.commondefs?.replacement_strings || {}) },
  };
}

/** Expand {placeholders} once, as the browser runtime does. */
export function expand(text, strings) {
  return text.replace(PLACEHOLDER, (m, key) =>
    key in strings ? strings[key] : m,
  );
}

/**
 * Build a child config from a parent config and an edited genome.
 *
 * :param parent: Parent network JSON.
 * :param genome: The edited genome (may hold only some keys).
 * :param locked: Text blocks every agent's expanded instructions must still contain.
 * :return: {config, errors[]}. With errors, config is null.
 */
export function applyGenome(parent, genome, { locked = [] } = {}) {
  const errors = [];
  const base = extractGenome(parent);
  const agents = { ...base.agents, ...(genome.agents || {}) };
  const strings = { ...base.strings, ...(genome.strings || {}) };

  for (const name of Object.keys(genome.agents || {})) {
    if (!(name in base.agents)) errors.push(`unknown agent '${name}'`);
  }
  for (const key of Object.keys(genome.strings || {})) {
    if (!(key in base.strings))
      errors.push(`new replacement string '${key}' is not allowed`);
  }
  const allText = (g) =>
    [...Object.values(g.agents), ...Object.values(g.strings)].join("\n");
  const parentUrls = new Set(
    (allText(base).match(URLISH) || []).map((u) => u.toLowerCase()),
  );
  for (const url of allText({ agents, strings }).match(URLISH) || []) {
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
