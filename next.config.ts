import type { NextConfig } from "next";

// Public agent files other agentic sites fetch from their own origin.
const CORS = [{ key: "Access-Control-Allow-Origin", value: "*" }];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  headers() {
    return [
      { source: "/agent-manifest.json", headers: CORS },
      { source: "/petri.network.json", headers: CORS },
      { source: "/links.json", headers: CORS },
      { source: "/agent-mcp.json", headers: CORS },
      { source: "/.well-known/:file*", headers: CORS },
      { source: "/webmcp.js", headers: CORS },
      { source: "/data/:file*", headers: CORS },
      {
        // The coded-tool sandbox refuses to run without this policy.
        source: "/runtime/sandbox-worker.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
          },
        ],
      },
      // Never X-Frame-Options or frame-ancestors on /bridge/: partners frame it.
    ];
  },
};

export default nextConfig;
