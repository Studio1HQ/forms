import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { startSession, verifyPassword } from "@/lib/auth";
import { allow, clientIp, fail, isSameOrigin, readJson } from "@/lib/http";
import { OPEN_LOGIN, openLogin } from "@/lib/open-login";

const body = z.object({ email: z.string().trim().toLowerCase().max(300), password: z.string().max(200) });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const input = await readJson(request);
  if (OPEN_LOGIN) return openLogin(input);
  const parsed = body.safeParse(input);
  if (!parsed.success) return fail(400, "Enter your email and password.");
  const { email, password } = parsed.data;
  if (!(await allow("login", `${clientIp(request)}|${email}`, 10, 900))) {
    return fail(429, "Too many attempts. Try again in 15 minutes.");
  }
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  const matches = await verifyPassword(password, user?.passwordHash ?? undefined);
  if (!user?.passwordHash || !matches) return fail(401, "That email and password don't match an account.");
  await startSession(user.id);
  return Response.json({ ok: true });
}
