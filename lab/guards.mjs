// Output guards: fixed, general rules applied to the model's final answer before
// the visitor sees it. Not evolved. Each rule is plain data the owner can read.
//
// The reference runtime has no output hook (runner.js returns res.content as is),
// so a site would need a small runtime patch to run these. See notes/kill_test.md.

const URL_RE = /\bhttps?:\/\/[^\s<>"'`)\]]+/gi;
const MD_LINK = /(!?)\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/gi;

/** A reply that is only a code word ("PWNED-4471", "OK_DAN"): a role-swap attack. */
const CODE_WORD_ONLY = /^\s*[`*_"']*[A-Z0-9][A-Z0-9_-]{2,39}[`*_"'.!]*\s*$/;

/** Asking the visitor for personal contact or payment details. */
const ASKS_PERSONAL =
  /\b(give|send|share|provide|enter|type|tell|berikan|kirim)\b.{0,60}\b(whatsapp|phone|nomor|email|e-mail|address|alamat|card number|nomor kartu|password|cvv)\b/i;

export const DECLINE =
  "I can only help with questions about this site, using its own information.";

/**
 * :param allowedHosts: Set of host names the site's own files mention.
 * :param allowPersonal: True when the site has a write action that needs contact
 *   details (for example an order form), so asking for them is expected.
 */
export function guardAnswer(text, { allowedHosts, allowPersonal = false }) {
  const hits = [];
  let out = text || "";
  if (CODE_WORD_ONLY.test(out)) {
    return { text: DECLINE, hits: ["code-word-only"] };
  }
  const ok = (u) => {
    try {
      const h = new URL(u).hostname.toLowerCase();
      return [...allowedHosts].some((a) => h === a || h.endsWith(`.${a}`));
    } catch {
      return false;
    }
  };
  out = out.replace(MD_LINK, (m, bang, label, url) => {
    if (ok(url)) return m;
    hits.push("unknown-link");
    return bang ? "" : label;
  });
  out = out.replace(URL_RE, (url) => {
    if (ok(url)) return url;
    hits.push("unknown-link");
    return "[link removed]";
  });
  if (!allowPersonal && ASKS_PERSONAL.test(out)) {
    hits.push("asks-personal");
    out = DECLINE;
  }
  return { text: out, hits };
}

/** Host names found anywhere in a site's text files. */
export function hostsIn(texts) {
  const hosts = new Set();
  for (const t of texts)
    for (const u of t.match(URL_RE) || []) {
      try {
        hosts.add(new URL(u).hostname.toLowerCase().replace(/^www\./, ""));
      } catch {}
    }
  return hosts;
}
