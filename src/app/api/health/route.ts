import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { emailReady } from "@/lib/email";
import { isReady } from "@/lib/providers";

export const dynamic = "force-dynamic";

/** For uptime checks, and the first place to look when something doesn't load. */
export async function GET() {
  let database = "ok";
  try {
    // Reads every column the newest changes touch, so a missing migration shows up too.
    const db = await getDb();
    await Promise.all([db.select().from(schema.users).limit(1), db.select({ id: schema.planChanges.id }).from(schema.planChanges).limit(1), db.select().from(schema.sessions).limit(1), db.select().from(schema.views).limit(1), db.select({ id: schema.orgIcons.id }).from(schema.orgIcons).limit(1), db.select({ version: schema.forms.version, responses: schema.forms.responses, linkRole: schema.orgs.inviteRole }).from(schema.forms).leftJoin(schema.orgs, eq(schema.orgs.id, schema.forms.orgId)).limit(1)]);
  } catch (error) {
    console.error("Health check failed:", error);
    const code = (error as { cause?: { code?: string } }).cause?.code;
    database = code === "42P01" || code === "42703" ? "needs npm run db:migrate" : "unreachable";
  }
  return Response.json(
    { database, google: isReady("google") ? "on" : "needs keys", github: isReady("github") ? "on" : "needs keys", starChecks: process.env.GITHUB_TOKEN ? "on" : "need GITHUB_TOKEN", email: emailReady() ? "on" : "needs RESEND_API_KEY" },
    { status: database === "ok" ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
