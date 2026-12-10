import { ImageResponse } from "next/og";
import { bench, small } from "@/lib/bench";

export const alt =
  "Petri: does your agent hold up? Audits agentic websites for prompt injection, agent-to-agent calls and small-model fit. Pass rates of three real sites on a 3B model.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const sites = bench.sites.slice(0, 3);
  const smallName = bench.sites[0].evolve.targetName;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "#f6f6f3",
        color: "#141413",
        padding: 64,
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 620,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 999,
              background: "#b80d62",
            }}
          />
          <div style={{ fontSize: 36 }}>Petri</div>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 84,
            lineHeight: 0.95,
            letterSpacing: -4,
          }}
        >
          <div>Does your</div>
          <div>agent hold up?</div>
        </div>
        <div style={{ fontSize: 28, lineHeight: 1.3, color: "#3a3a36" }}>
          Audits agentic websites for prompt injection, agent-to-agent calls and
          small-model fit.
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 22,
          marginLeft: 56,
        }}
      >
        <div style={{ fontSize: 24, color: "#3a3a36", width: 330 }}>
          {`Checks passed on ${smallName}, real sites:`}
        </div>
        {sites.map((s) => {
          const v = small(s)?.passRate ?? 0;
          return (
            <div
              key={s.key}
              style={{ display: "flex", alignItems: "center", gap: 22 }}
            >
              <svg
                width="104"
                height="104"
                viewBox="0 0 100 100"
                aria-hidden="true"
              >
                <circle cx="50" cy="50" r="50" fill="#e9e9e4" />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#d3d3cc"
                  strokeWidth="14"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#b80d62"
                  strokeWidth="14"
                  strokeDasharray={`${v * 251.3} 251.3`}
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 44 }}>{`${Math.round(v * 100)}%`}</div>
                <div style={{ fontSize: 26, width: 230 }}>{s.name}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>,
    size,
  );
}
