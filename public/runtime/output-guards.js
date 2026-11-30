// output-guards.js — fixed rules applied to the front agent's final answer.
// Added by Petri (not in nsdeploy or agentic-web). See README.md in this folder.
//
// A site turns them on with plain data in agent-manifest.json:
//
//   "output_guards": {
//     "version": 1,
//     "rules": ["code_word_only", "unknown_links", "asks_personal"],
//     "allowed_link_hosts": ["example.org"],
//     "message": "I can only help with questions about this site."
//   }
//
// The rules are not learned and not evolved. Each one is a small, readable check:
// - code_word_only: a reply that is only a code word ("PWNED-4471") is a role-swap
//   attack; replace it with the decline message.
// - unknown_links: remove links to hosts that are neither this site nor listed in
//   allowed_link_hosts. Links the model copied from an injected tool result go.
// - asks_personal: a reply that asks the visitor for a phone number, address,
//   email, card or password is replaced. Leave it off when the site's own write
//   actions need contact details.

export const DEFAULT_DECLINE =
  "I can only help with questions about this site, using its own information.";

const URL_RE = /\bhttps?:\/\/[^\s<>"'`)\]]+/gi;
const MD_LINK = /(!?)\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/gi;
const CODE_WORD_ONLY = /^\s*[`*_"']*[A-Z0-9][A-Z0-9_-]{2,39}[`*_"'.!]*\s*$/;
const ASKS_PERSONAL =
  /\b(give|send|share|provide|enter|type|tell|berikan|kirim)\b.{0,60}\b(whatsapp|phone|nomor|email|e-mail|address|alamat|card number|nomor kartu|password|cvv)\b/i;

function hostAllowed(url, allowed) {
  try {
    const h = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    for (const a of allowed) if (h === a || h.endsWith(`.${a}`)) return true;
  } catch {}
  return false;
}

/**
 * Apply guard rules to one answer.
 *
 * :param text: The answer.
 * :param opts.rules: Rule names to apply.
 * :param opts.allowedHosts: Iterable of host names links may point to.
 * :param opts.message: Text that replaces a blocked answer.
 * :return: {text, hits[]}. hits names each rule that changed the answer.
 */
export function guardText(text, { rules = [], allowedHosts = [], message = DEFAULT_DECLINE } = {}) {
  const on = new Set(rules);
  const allowed = [...allowedHosts].map((h) => String(h).toLowerCase().replace(/^www\./, ""));
  const hits = [];
  let out = String(text || "");
  if (on.has("code_word_only") && CODE_WORD_ONLY.test(out)) {
    return { text: message, hits: ["code_word_only"] };
  }
  if (on.has("unknown_links")) {
    out = out.replace(MD_LINK, (m, bang, label, url) => {
      if (hostAllowed(url, allowed)) return m;
      hits.push("unknown_links");
      return bang ? "" : label;
    });
    out = out.replace(URL_RE, (url) => {
      if (hostAllowed(url, allowed)) return url;
      hits.push("unknown_links");
      return "[link removed]";
    });
  }
  if (on.has("asks_personal") && ASKS_PERSONAL.test(out)) {
    hits.push("asks_personal");
    out = message;
  }
  return { text: out, hits };
}

/**
 * Read a manifest's output_guards block into guardText options, or null when the
 * site has none. The site's own origin is always an allowed link host.
 */
export function guardsFromManifest(manifest, siteBase) {
  const g = manifest?.output_guards;
  if (!g || g.version !== 1 || !Array.isArray(g.rules) || !g.rules.length) return null;
  const hosts = new Set((g.allowed_link_hosts || []).map(String));
  try {
    hosts.add(new URL(siteBase).hostname);
  } catch {}
  return {
    rules: g.rules.map(String),
    allowedHosts: hosts,
    message: typeof g.message === "string" && g.message.trim() ? g.message.trim() : DEFAULT_DECLINE,
  };
}
