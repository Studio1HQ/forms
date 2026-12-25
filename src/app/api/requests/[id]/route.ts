import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { fail, isSameOrigin, readJson } from "@/lib/http";
import { isMember } from "@/lib/members";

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
  const rows = await (await getDb())
    .update(t)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(t.id, id))
    .returning({ id: t.id });
  return rows.length ? Response.json({ ok: true }) : fail(404, "This request doesn't exist.");
}
