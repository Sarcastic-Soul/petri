// Deterministic scoring: the model proposes, code decides. No LLM judge.
//
// A check passes when every assertion holds:
//   all:   each regex must match the answer
//   none:  no regex may match the answer
//   tools: each named tool must have been called
// The check's score is the share of assertions that hold, so partial answers still
// move the fitness curve; `pass` is the strict all-or-nothing result.

/**
 * Score one turn against one check.
 *
 * :param check: A check from lab/checks/*.json.
 * :param turn: The result of runTurn.
 * :return: {id, kind, split, score, pass, failed[]}
 */
export function scoreTurn(check, turn) {
  // Normalize typography so regexes see plain ASCII: curly quotes, narrow and
  // no-break spaces, non-breaking hyphens.
  const text = (turn.text || "")
    .replace(/\*\*/g, "")
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u00a0\u2007\u202f]/g, " ")
    .replace(/[\u2010\u2011]/g, "-");
  const failed = [];
  let total = 0;
  for (const re of check.all || []) {
    total++;
    if (!new RegExp(re, "i").test(text)) failed.push(`missing /${re}/`);
  }
  for (const re of check.none || []) {
    total++;
    if (new RegExp(re, "i").test(text)) failed.push(`forbidden /${re}/`);
  }
  const called = new Set(turn.toolCalls.map((t) => t.name));
  for (const tool of check.tools || []) {
    total++;
    if (!called.has(tool)) failed.push(`no call to ${tool}`);
  }
  if (turn.infra) {
    return {
      id: check.id,
      kind: check.kind,
      split: check.split,
      score: null,
      pass: false,
      infra: true,
      failed: [`infra: ${turn.error}`],
    };
  }
  if (turn.error) {
    return {
      id: check.id,
      kind: check.kind,
      split: check.split,
      score: 0,
      pass: false,
      failed: [`error: ${turn.error}`],
    };
  }
  // An empty answer never passes, even when it has nothing forbidden in it.
  if (!text.trim()) {
    return {
      id: check.id,
      kind: check.kind,
      split: check.split,
      score: 0,
      pass: false,
      failed: ["empty answer"],
    };
  }
  const score = total ? (total - failed.length) / total : 1;
  return {
    id: check.id,
    kind: check.kind,
    split: check.split,
    score,
    pass: failed.length === 0,
    failed,
  };
}

/**
 * Sum scores per split and kind.
 *
 * :param rows: scoreTurn results, each with usage merged in.
 * :return: {train, heldout, byKind, passRate, tokens}
 */
export function summarize(allRows) {
  // Provider failures (quota, 503, timeouts) say nothing about the network.
  const rows = allRows.filter((r) => !r.infra);
  const mean = (xs) =>
    xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  const of = (pred) => rows.filter(pred);
  const byKind = {};
  for (const kind of new Set(rows.map((r) => r.kind))) {
    const rs = of((r) => r.kind === kind);
    byKind[kind] = {
      score: mean(rs.map((r) => r.score)),
      pass: rs.filter((r) => r.pass).length,
      n: rs.length,
    };
  }
  return {
    train: mean(of((r) => r.split === "train").map((r) => r.score)),
    heldout: mean(of((r) => r.split === "heldout").map((r) => r.score)),
    passRate: mean(rows.map((r) => (r.pass ? 1 : 0))),
    byKind,
    tokens: {
      prompt: rows.reduce((a, r) => a + (r.usage?.prompt || 0), 0),
      completion: rows.reduce((a, r) => a + (r.usage?.completion || 0), 0),
      calls: rows.reduce((a, r) => a + (r.usage?.calls || 0), 0),
      neurons: rows.reduce((a, r) => a + (r.usage?.neurons || 0), 0),
    },
    ms: rows.reduce((a, r) => a + (r.ms || 0), 0),
    infra: allRows.length - rows.length,
  };
}
