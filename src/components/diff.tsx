/**
 * Line diff of two instruction texts (LCS on lines). Small enough to run at build time.
 */
type Op = { kind: "same" | "add" | "del"; text: string };

function diffLines(a: string, b: string): Op[] {
  const A = a.split("\n");
  const B = b.split("\n");
  const n = A.length;
  const m = B.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array(m + 1).fill(0),
  );
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] =
        A[i] === B[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: Op[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) {
      out.push({ kind: "same", text: A[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1])
      out.push({ kind: "del", text: A[i++] });
    else out.push({ kind: "add", text: B[j++] });
  }
  while (i < n) out.push({ kind: "del", text: A[i++] });
  while (j < m) out.push({ kind: "add", text: B[j++] });
  return out;
}

export function InstructionDiff({
  before,
  after,
}: {
  before: string;
  after: string;
}) {
  const ops = diffLines(before.trim(), after.trim());
  const added = ops.filter((o) => o.kind === "add").length;
  const removed = ops.filter((o) => o.kind === "del").length;
  return (
    <div>
      <p className="small muted">
        {removed} lines removed, {added} lines added. Removed lines are struck
        through; added lines are marked with a plus.
      </p>
      <pre
        // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region must be reachable by keyboard
        tabIndex={0}
        className="mt-4 max-h-[70svh] overflow-y-auto overflow-x-hidden p-5 text-[0.95rem] leading-relaxed whitespace-pre-wrap break-words"
        style={{ background: "var(--surface)", fontFamily: "inherit" }}
      >
        {ops.map((o, k) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: lines have no identity
            key={k}
            className="block pl-6 -indent-6"
            style={
              o.kind === "add"
                ? { background: "var(--field-2)" }
                : o.kind === "del"
                  ? { background: "#f3d3d0", textDecoration: "line-through" }
                  : undefined
            }
          >
            <span
              aria-hidden="true"
              className="inline-block w-6 indent-0 select-none"
            >
              {o.kind === "add" ? "+" : o.kind === "del" ? "−" : " "}
            </span>
            <span className="sr-only">
              {o.kind === "add"
                ? "Added: "
                : o.kind === "del"
                  ? "Removed: "
                  : ""}
            </span>
            {o.text || " "}
          </span>
        ))}
      </pre>
    </div>
  );
}
