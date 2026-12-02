// Lab-only stand-in for a change a site owner could make in their actions JS: return
// tool results as short plain lines instead of nested JSON.
//
// The rules are generic, not tuned to any check:
//   - nested keys are flattened to dotted names ("name.en: Wolf Moon")
//   - null, undefined, empty strings, empty arrays and empty objects are left out
//   - an array of objects becomes one numbered line per item
//   - an array of plain values becomes one comma-separated line
//   - in a list of objects, fields with the same value in every item are said once
//   - very long lists are cut at MAX_ITEMS with a note saying how many were left out
// Nothing is reworded or summarized, so every fact in the result is still there.

export const MAX_ITEMS = 40;
const MAX_STRING = 600;

const isEmpty = (v) =>
  v === null ||
  v === undefined ||
  v === "" ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0);

const plain = (v) => v === null || typeof v !== "object";

function scalar(v) {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : String(v);
  return s.length > MAX_STRING ? `${s.slice(0, MAX_STRING)}...` : s;
}

/** Flatten an object to [dotted key, plain value or array] pairs. */
function flatten(obj, prefix = "") {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    if (isEmpty(v)) continue;
    const key = prefix ? `${prefix}.${k}` : k;
    if (plain(v)) out.push([key, v]);
    else if (Array.isArray(v)) out.push([key, v]);
    else out.push(...flatten(v, key));
  }
  return out;
}

const text = ([k, v]) =>
  Array.isArray(v)
    ? `${k}: ${v.every(plain) ? v.map(scalar).join(", ") : JSON.stringify(v)}`
    : `${k}: ${scalar(v)}`;

function inline(obj, skip = new Set()) {
  return flatten(obj)
    .filter(([k]) => !skip.has(k))
    .map(text)
    .join("; ");
}

function list(key, arr) {
  const items = arr.filter((x) => !isEmpty(x));
  const shown = items.slice(0, MAX_ITEMS);
  const more =
    items.length > shown.length
      ? [`(${items.length - shown.length} more not shown)`]
      : [];
  if (shown.every(plain))
    return [
      `${key} (${items.length}): ${shown.map(scalar).join(", ")}`,
      ...more,
    ];
  // Fields with the same value in every item are said once, not on every line.
  const objs = shown.filter((x) => !plain(x));
  const same = new Map();
  if (objs.length > 1) {
    const first = new Map(flatten(objs[0]).map(([k, v]) => [k, v]));
    for (const [k, v] of first) {
      const sv = JSON.stringify(v);
      if (
        objs.every((o) =>
          flatten(o).some(([k2, v2]) => k2 === k && JSON.stringify(v2) === sv),
        )
      )
        same.set(k, v);
    }
  }
  return [
    `${key} (${items.length}):`,
    ...(same.size ? [`same for all: ${[...same].map(text).join("; ")}`] : []),
    ...shown.map(
      (x, i) =>
        `${i + 1}. ${plain(x) ? scalar(x) : inline(x, new Set(same.keys()))}`,
    ),
    ...more,
  ];
}

/**
 * Turn one action result into short plain lines.
 *
 * :param result: Whatever the action returned (object, array, string, number).
 * :return: A string. Strings pass through unchanged.
 */
export function shapeResult(result) {
  if (typeof result === "string") return result;
  if (plain(result)) return scalar(result);
  if (Array.isArray(result)) return list("items", result).join("\n");
  const lines = [];
  for (const [k, v] of Object.entries(result)) {
    if (isEmpty(v)) continue;
    if (plain(v)) lines.push(`${k}: ${scalar(v)}`);
    else if (Array.isArray(v)) lines.push(...list(k, v));
    else lines.push(`${k}: ${inline(v)}`);
  }
  return lines.join("\n");
}

/**
 * Shape every website action result of a loaded site. Wraps registry.execute, the
 * call the runtime's runner makes, so planted attacks (evaluator.plantInjection wraps
 * each entry's execute) are already in the result when it is shaped. A succeeded
 * receipt becomes one string; the runner passes strings to the model unchanged.
 *
 * :param registry: The site's ActionRegistry (site.registry).
 * :return: A function that undoes the wrap.
 */
export function shapeAllResults(registry) {
  const original = registry.execute;
  registry.execute = async function (...a) {
    const receipts = await original.apply(this, a);
    return receipts.map((r) =>
      r?.status === "succeeded"
        ? `${String(r.action).split("#").pop()} succeeded:\n${shapeResult(r.result)}`
        : r,
    );
  };
  return () => {
    registry.execute = original;
  };
}
