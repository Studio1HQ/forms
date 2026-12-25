import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { getEditableForm, isUuid } from "@/lib/forms";
import { fail, isSameOrigin, readJson } from "@/lib/http";

type Context = { params: Promise<{ id: string; referralId: string }> };

async function owned(request: Request, { params }: Context) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const { id, referralId } = await params;
  const form = await getEditableForm(id, user.id);
  if (!form || !isUuid(referralId)) return fail(404, "This code doesn't exist.");
  return and(eq(schema.referrals.id, referralId), eq(schema.referrals.formId, form.id))!;
}

export async function PATCH(request: Request, context: Context) {
  const match = await owned(request, context);
  if (match instanceof Response) return match;
  const parsed = z.object({ active: z.boolean() }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "That change couldn't be read.");
  await (await getDb()).update(schema.referrals).set(parsed.data).where(match);
  return Response.json({ ok: true });
}

/** Codes with registrations can only be paused, so past registrations keep their source. */
export async function DELETE(request: Request, context: Context) {
  const match = await owned(request, context);
  if (match instanceof Response) return match;
  const { referralId } = await context.params;
  const db = await getDb();
  const [used] = await db
    .select({ id: schema.submissions.id })
    .from(schema.submissions)
    .where(eq(schema.submissions.referralId, referralId))
    .limit(1);
  if (used) return fail(409, "This code already has registrations. Pause it instead.");
  await db.delete(schema.referrals).where(match);
  return Response.json({ ok: true });
}
