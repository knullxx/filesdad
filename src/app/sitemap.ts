import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { toolsRegistry } from "@/config/tools";

export const dynamic = "force-static";

const STATIC_ROUTES = [
  "/",
  "/pdf-tools/",
  "/image-tools/",
  "/about/",
  "/privacy-policy/",
  "/terms-of-service/",
  "/contact/",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const readyToolRoutes = toolsRegistry
    .filter((tool) => tool.status === "ready")
    .map((tool) => tool.slug);

  const allRoutes = [...STATIC_ROUTES, ...readyToolRoutes];
  const lastModified = new Date("2026-12-15T00:00:00Z");

  return allRoutes.map((route) => ({
    url: `${siteConfig.url}${route}`,
    lastModified,
    changeFrequency: route === "/" ? "weekly" : "monthly",
    priority: route === "/" ? 1.0 : route === "/pdf-tools/" || route === "/image-tools/" ? 0.9 : 0.8,
  }));
}
