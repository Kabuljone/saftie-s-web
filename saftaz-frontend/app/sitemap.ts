import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/config";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes: { path: string; priority: number; freq: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
    { path: "", priority: 1, freq: "daily" },
    { path: "/live", priority: 0.9, freq: "hourly" },
    { path: "/videos", priority: 0.8, freq: "daily" },
    { path: "/games", priority: 0.7, freq: "weekly" },
    { path: "/community", priority: 0.6, freq: "daily" },
    { path: "/events", priority: 0.7, freq: "daily" },
    { path: "/about", priority: 0.5, freq: "monthly" },
    { path: "/privacy", priority: 0.2, freq: "yearly" },
    { path: "/terms", priority: 0.2, freq: "yearly" },
  ];
  return routes.map((r) => ({ url: `${siteConfig.url}${r.path}`, changeFrequency: r.freq, priority: r.priority }));
}
