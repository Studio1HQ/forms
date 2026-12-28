import { getUser } from "@/lib/auth";
import { fail, readBytes } from "@/lib/http";
import { isSiteHost } from "@/lib/sources";

/** Only pictures that can't hold scripts, so no SVG. */
const TYPES = /^image\/(png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon)$/;
const MOST = 100_000;

/**
 * DuckDuckGo finds a site's icon. Asking from here, and not from the browser, tells it the site's name and nothing about
 * who is looking. And as visitors can make up the site they say they came from, that site itself is never opened.
 */
async function iconOf(host: string) {
  try {
    const res = await fetch(`https://icons.duckduckgo.com/ip3/${host}.ico`, { signal: AbortSignal.timeout(5000) });
    const type = res.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    const bytes = res.ok && TYPES.test(type) ? await readBytes(res, MOST) : null;
    return bytes?.length ? { bytes, type } : null;
  } catch {
    return null;
  }
}

/** The icon of a site that people came from, for the Insights page. Sites without one get a globe. */
export async function GET(_request: Request, { params }: { params: Promise<{ host: string }> }) {
  if (!(await getUser())) return fail(401, "Your session has ended. Log in again.");
  const { host } = await params;
  const icon = isSiteHost(host) ? await iconOf(host) : null;
  if (!icon) return new Response(null, { status: 302, headers: { location: "/logos/site.svg", "cache-control": "private, max-age=86400" } });
  return new Response(new Uint8Array(icon.bytes), { headers: { "content-type": icon.type, "cache-control": "private, max-age=604800" } });
}
