import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

// Read APP_URL when the site runs, not when it is built.
export const dynamic = "force-dynamic";

/** The pictures shown with links to forms are under /api/, and apps such as X and LinkedIn only load what this allows. */
const PICTURES = "/api/banners/";

/** Open to search engines and AI crawlers. People's forms (/f/…) carry their own "noindex", which crawlers must be able to read. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", PICTURES], disallow: ["/api/", "/dashboard", "/overview", "/forms/"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
