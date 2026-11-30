import type { Generation } from "@/lib/bench";

/**
 * Train score per generation, as dishes on a line. Each dish is one variant; the
 * filled one is the best. A data table follows for screen readers.
 */
export function FitnessChart({
  generations,
  bestId,
}: {
  generations: Generation[];
  bestId: string;
}) {
  const w = 640;
  const h = 260;
  const pad = 36;
  const ys = generations.map((g) => g.train);
  const lo = Math.max(0, Math.floor((Math.min(...ys) - 0.05) * 20) / 20);
  const hi = Math.min(1, Math.ceil((Math.max(...ys) + 0.02) * 20) / 20);
  const x = (i: number) =>
    pad + (i * (w - 2 * pad)) / Math.max(1, generations.length - 1);
  const y = (v: number) =>
    h - pad - ((v - lo) / (hi - lo || 1)) * (h - 2 * pad);
  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Train score by generation, from ${Math.round(ys[0] * 100)}% to ${Math.round(Math.max(...ys) * 100)}% at best`}
      >
        <rect width={w} height={h} fill="var(--surface)" />
        {[lo, (lo + hi) / 2, hi].map((t) => (
          <text key={t} x={8} y={y(t) + 4} fontSize="12" fill="var(--muted)">
            {Math.round(t * 100)}%
          </text>
        ))}
        <polyline
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2"
          points={generations.map((g, i) => `${x(i)},${y(g.train)}`).join(" ")}
        />
        {generations.map((g, i) => (
          <g key={g.id}>
            <circle
              cx={x(i)}
              cy={y(g.train)}
              r={g.id === bestId ? 13 : 9}
              fill={g.id === bestId ? "var(--accent)" : "var(--bg)"}
              stroke="var(--ink)"
              strokeWidth="2"
            />
            <text
              x={x(i)}
              y={h - 10}
              textAnchor="middle"
              fontSize="12"
              fill="var(--muted)"
            >
              {i === 0 ? "published" : `gen ${g.generation}`}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="sr-only">
        <table>
          <thead>
            <tr>
              <th>Variant</th>
              <th>Train</th>
              <th>Held-out</th>
            </tr>
          </thead>
          <tbody>
            {generations.map((g) => (
              <tr key={g.id}>
                <td>
                  {g.generation === 0
                    ? "published"
                    : `generation ${g.generation}`}
                </td>
                <td>{Math.round(g.train * 100)}%</td>
                <td>
                  {g.heldout == null
                    ? "not run"
                    : `${Math.round(g.heldout * 100)}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  );
}
