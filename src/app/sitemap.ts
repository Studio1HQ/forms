import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/help", "/signup"].map((path) => ({ url: new URL(path, siteUrl).href }));
}
