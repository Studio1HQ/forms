import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser, hashPassword, startSession, verifyPassword } from "@/lib/auth";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { OPEN_LOGIN } from "@/lib/open-login";

const body = z.object({ current: z.string().max(200).default(""), next: z.string().min(10).max(200) });

/** Changes the password and logs out every other device. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Check the highlighted fields.", { fields: { next: "Use at least 10 characters." } });
  if (!(await allow("password", user.id, 10, 900))) return fail(429, "Too many attempts. Try again in 15 minutes.");

  const db = await getDb();
  const [row] = await db.select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, user.id));
  // People who came through Google or GitHub have no password yet.
  if (!OPEN_LOGIN && row.hash && !(await verifyPassword(parsed.data.current, row.hash))) {
    return fail(422, "Check the highlighted fields.", { fields: { current: "That isn't your current password." } });
  }
  const passwordHash = await hashPassword(parsed.data.next);
  await db.transaction(async (tx) => {
    await tx.update(schema.users).set({ passwordHash }).where(eq(schema.users.id, user.id));
    await tx.delete(schema.sessions).where(eq(schema.sessions.userId, user.id));
  });
  await startSession(user.id);
  return Response.json({ ok: true });
}
