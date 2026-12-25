import { and, count, eq, gte, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { emailLater } from "@/lib/email";
import { requestAsked } from "@/lib/email-templates";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { siteOrigin } from "@/lib/origin";
import { planOf } from "@/lib/plans";
import { FIRST_WITH_SETUP, KIND_IDS, SETUP_IDS, kindLabel, monthStart } from "@/lib/requests";
import { CONTACT } from "@/lib/site";

const body = z.object({
  kind: z.enum(KIND_IDS, "Choose what you need."),
  details: z.string().trim().min(1, "Tell us what you need.").max(4000, "Use at most 4,000 characters."),
});

/** Someone with an account asks Studio1 for something. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(400, "Check the highlighted fields.", { fields: Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message])) });
  }
  const { kind, details } = parsed.data;
  const db = await getDb();
  const t = schema.requests;
  if (SETUP_IDS.includes(kind)) {
    const { name, setups } = planOf(user.plan);
    if (!setups) return fail(403, `Setup requests start on the ${FIRST_WITH_SETUP.name} plan.`);
    const [{ used }] = await db
      .select({ used: count() })
      .from(t)
      .where(and(eq(t.userId, user.id), inArray(t.kind, SETUP_IDS), gte(t.createdAt, monthStart())));
    if (used >= setups) return fail(403, `You've used this month's setup requests on the ${name} plan. More arrive on the 1st.`);
  }
  if (!(await allow("requests", user.id, 20, 3600))) return fail(429, "Too many requests. Try again in an hour.");
  const [row] = await db.insert(t).values({ userId: user.id, kind, details }).returning({ id: t.id });
  const facts: [string, string][] = [["Name", user.name], ["Email", user.email], ["Plan", planOf(user.plan).name]];
  emailLater(CONTACT, requestAsked({ kind: kindLabel(kind), details, facts, url: `${await siteOrigin()}/settings/requests` }), { replyTo: user.email });
  return Response.json(row);
}
