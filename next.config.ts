import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

const policy = (frameAncestors: string) =>
  [
    "default-src 'self'",
    // Next.js puts small scripts in the page itself.
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    // Videos in forms. lib/video.ts makes links to these two only.
    "frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Cloudflare keeps .next/cache between builds, and a deploy came out with old pages. Every build starts fresh.
  experimental: { turbopackFileSystemCacheForBuild: false },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Content-Security-Policy", value: policy("'none'") },
        ],
      },
      // Logos change rarely. Browsers reuse them for a day, then check for a new one in the background.
      ...["/agents/:file", "/brand/:file", "/email/:file", "/logos/:file", "/:file(studio1-.*\\.svg)"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      })),
      // Forms are the only pages other sites may show inside theirs.
      { source: "/embed/:slug", headers: [{ key: "Content-Security-Policy", value: policy("*") }] },
      // What people sent with a response. An SVG or PDF can hold scripts, and none of them may run here. Browsers centre a picture in its own tab with a style. A route can't set this itself: the policy above would replace it.
      { source: "/api/forms/:id/uploads/:upload", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; style-src 'unsafe-inline'; sandbox" }] },
    ];
  },
  // The badge covered buttons in the corners.
  devIndicators: false,
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: { "/*": ["./drizzle/**/*"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
