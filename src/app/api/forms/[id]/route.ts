import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { formDocSchema } from "@/lib/form";
import { saveForm } from "@/lib/form-actions";
import { getOwnedForm } from "@/lib/forms";
import { fail, isSameOrigin, readJson } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

const body = z.object({
  doc: formDocSchema.optional(),
  status: z.enum(["draft", "live", "closed"]).optional(),
});

async function owned(request: Request, { params }: Context) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  return (await getOwnedForm((await params).id, user.id)) ?? fail(404, "This form doesn't exist.");
}

export async function PATCH(request: Request, context: Context) {
  const form = await owned(request, context);
  if (form instanceof Response) return form;
  const parsed = body.safeParse(await readJson(request, 1_000_000));
  if (!parsed.success) return fail(400, "Some of the text is too long to save. Shorten it and try again.");

  const result = await saveForm(form, parsed.data);
  return "problem" in result ? fail(422, result.problem) : Response.json(result);
}

export async function DELETE(request: Request, context: Context) {
  const form = await owned(request, context);
  if (form instanceof Response) return form;
  await (await getDb()).delete(schema.forms).where(eq(schema.forms.id, form.id));
  return Response.json({ ok: true });
}
