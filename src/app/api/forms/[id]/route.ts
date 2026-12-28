import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { emailsOf, formDocSchema } from "@/lib/form";
import { saveForm } from "@/lib/form-actions";
import { getReadableForm } from "@/lib/forms";
import { fail, isSameOrigin, readJson } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

const body = z.object({
  doc: formDocSchema.optional(),
  status: z.enum(["draft", "live", "closed"]).optional(),
  /** The version the edits were made to. */
  version: z.number().int().optional(),
  /** Turns the emails about new responses on or off, and leaves the rest of the form as it is. */
  notify: z.boolean().optional(),
});

async function find(request: Request, { params }: Context) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const found = await getReadableForm((await params).id, user.id);
  return found?.canEdit ? { ...found, user } : fail(404, "This form doesn't exist.");
}

export async function PATCH(request: Request, context: Context) {
  const found = await find(request, context);
  if (found instanceof Response) return found;
  const parsed = body.safeParse(await readJson(request, 1_000_000));
  if (!parsed.success) return fail(400, "Some of the text is too long to save. Shorten it and try again.");

  const { notify, ...change } = parsed.data;
  const { doc, version } = found.form;
  const result = await saveForm(found.form, found.user.id, notify === undefined ? change : { doc: { ...doc, emails: { ...emailsOf(doc), notify } }, version });
  if (!("problem" in result)) return Response.json(result);
  return fail(result.conflict ? 409 : 422, result.problem, result.closes ? { fields: { closes: result.problem } } : {});
}

export async function DELETE(request: Request, context: Context) {
  const found = await find(request, context);
  if (found instanceof Response) return found;
  if (!found.canDelete) return fail(403, "Only the person who made this form, or an owner of its organization, can delete it.");
  await (await getDb()).delete(schema.forms).where(eq(schema.forms.id, found.form.id));
  return Response.json({ ok: true });
}
