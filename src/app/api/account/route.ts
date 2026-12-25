import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { fail, isSameOrigin, readJson } from "@/lib/http";

const body = z.object({ name: z.string().trim().min(1, "Enter your name.").max(100) });

export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Enter a name of up to 100 characters.");
  const db = await getDb();
  await db.update(schema.users).set({ name: parsed.data.name }).where(eq(schema.users.id, user.id));
  return Response.json({ ok: true });
}
