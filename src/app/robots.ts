import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

// Read APP_URL when the site runs, not when it is built.
export const dynamic = "force-dynamic";

/** Open to search engines and AI crawlers. People's forms (/f/…) carry their own "noindex", which crawlers must be able to read. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/forms/"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
