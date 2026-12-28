import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { getEditableForm, isUuid } from "@/lib/forms";
import { fail, isSameOrigin } from "@/lib/http";

type Context = { params: Promise<{ id: string; responseId: string }> };

/** Deletes one response with its pictures and files. The database counts the form's responses again by itself. */
export async function DELETE(request: Request, { params }: Context) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const { id, responseId } = await params;
  const form = await getEditableForm(id, user.id);
  if (!form) return fail(404, "This form doesn't exist.");
  const { submissions: t } = schema;
  const gone = isUuid(responseId) ? await (await getDb()).delete(t).where(and(eq(t.id, responseId), eq(t.formId, form.id))).returning({ id: t.id }) : [];
  return gone.length ? Response.json({ ok: true }) : fail(404, "This response has already been deleted.");
}
