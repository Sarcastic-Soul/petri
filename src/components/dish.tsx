/**
 * The motif: a culture dish seen from above. The filled share of the ring is the
 * pass rate; the number in the middle says it in words for screen readers too.
 */
export function Dish({
  value,
  label,
  size = 160,
  fill = "var(--accent)",
  ground = "var(--surface)",
}: {
  value: number | null;
  label: string;
  size?: number;
  fill?: string;
  ground?: string;
}) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const v = value ?? 0;
  return (
    <figure
      className="m-0 inline-flex flex-col items-center gap-2"
      style={{ width: size }}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        role="img"
        aria-label={`${label}: ${value == null ? "not measured" : `${Math.round(v * 100)}% passed`}`}
      >
        <circle cx="50" cy="50" r="50" fill={ground} />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={fill}
          strokeWidth="12"
          strokeDasharray={`${c * v} ${c}`}
          transform="rotate(-90 50 50)"
          style={{
            transition: "stroke-dasharray 600ms cubic-bezier(.2,.7,.2,1)",
          }}
        />
        <text
          x="50"
          y="56"
          textAnchor="middle"
          fontSize="22"
          fontWeight="500"
          fill="currentColor"
          style={{
            fontVariantNumeric: "tabular-nums",
            letterSpacing: "-0.03em",
          }}
        >
          {value == null ? "–" : `${Math.round(v * 100)}%`}
        </text>
      </svg>
      <figcaption className="small text-center leading-tight">
        {label}
      </figcaption>
    </figure>
  );
}
