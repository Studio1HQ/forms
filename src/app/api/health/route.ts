import { getDb, schema } from "@/db";
import { isReady } from "@/lib/social-login";

export const dynamic = "force-dynamic";

/** For uptime checks, and the first place to look when something doesn't load. */
export async function GET() {
  let database = "ok";
  try {
    // Reads every column of the newest table change, so a missing migration shows up too.
    await (await getDb()).select().from(schema.users).limit(1);
  } catch (error) {
    console.error("Health check failed:", error);
    const code = (error as { cause?: { code?: string } }).cause?.code;
    database = code === "42P01" || code === "42703" ? "needs npm run db:migrate" : "unreachable";
  }
  return Response.json(
    { database, google: isReady("google") ? "on" : "needs keys", github: isReady("github") ? "on" : "needs keys" },
    { status: database === "ok" ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
