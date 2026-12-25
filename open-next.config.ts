import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Pages built ahead of time are served from the Worker's static files. Nothing on the site is revalidated.
export default defineCloudflareConfig({ incrementalCache: staticAssetsIncrementalCache });
