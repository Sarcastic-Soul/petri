import type { MetadataRoute } from "next";
import { bench } from "@/lib/bench";

const BASE = "https://petri-agents.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const at = new Date(bench.generatedAt);
  return [
    { url: `${BASE}/`, lastModified: at, priority: 1 },
    { url: `${BASE}/lab`, lastModified: at },
    { url: `${BASE}/arena`, lastModified: at },
    { url: `${BASE}/check`, lastModified: at },
    { url: `${BASE}/method`, lastModified: at },
    { url: `${BASE}/ask`, lastModified: at },
    ...bench.sites.map((s) => ({
      url: `${BASE}/sites/${s.key}`,
      lastModified: at,
    })),
  ];
}
