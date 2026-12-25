import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { emailLater } from "@/lib/email";
import { requestUpdated } from "@/lib/email-templates";
import { isUuid } from "@/lib/forms";
import { fail, isSameOrigin, readJson } from "@/lib/http";
import { isMember } from "@/lib/members";
import { siteOrigin } from "@/lib/origin";
import { kindLabel, STATUSES } from "@/lib/requests";

const body = z.object({ status: z.enum(["open", "doing", "done"]), reply: z.string().trim().max(4000) });

/** Studio1 answers a request or moves it along. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const { id } = await params;
  if (!isMember(user.email) || !isUuid(id)) return fail(404, "This request doesn't exist.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Use at most 4,000 characters.");
  const t = schema.requests;
  const { users } = schema;
  const db = await getDb();
  const [before] = await db.select({ kind: t.kind, status: t.status, reply: t.reply, email: users.email }).from(t).innerJoin(users, eq(users.id, t.userId)).where(eq(t.id, id));
  if (!before) return fail(404, "This request doesn't exist.");
  const { status, reply } = parsed.data;
  await db.update(t).set({ status, reply, updatedAt: new Date() }).where(eq(t.id, id));
  const answered = reply !== before.reply ? reply : "";
  // Going back to "Received" is Studio1 correcting itself, which is no news.
  if (answered || (status !== before.status && status !== "open")) {
    emailLater(before.email, requestUpdated({ kind: kindLabel(before.kind), status: STATUSES[status], reply: answered, url: `${await siteOrigin()}/request` }));
  }
  return Response.json({ ok: true });
}
