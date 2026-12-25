import { JOIN } from "@/lib/access";
import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/docs", "/assets", "/privacy", "/terms", JOIN.path].map((path) => ({ url: new URL(path, siteUrl).href }));
}
