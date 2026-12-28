import { z } from "zod";
import { getUser } from "@/lib/auth";
import { hasCodeQuestion, MAX_FIELDS, withCodeQuestion } from "@/lib/form";
import { createReferral, saveForm } from "@/lib/form-actions";
import { getEditableForm } from "@/lib/forms";
import { fail, isSameOrigin, readJson } from "@/lib/http";

const body = z.object({ name: z.string().trim().min(1).max(80), code: z.string().max(60) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const form = await getEditableForm((await params).id, user.id);
  if (!form) return fail(404, "This form doesn't exist.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Enter a name of up to 80 characters.", { fields: { name: "Enter the name of a person or community." } });

  const result = await createReferral(form.id, parsed.data.name, parsed.data.code);
  if ("problem" in result) return fail(422, "Check the highlighted fields.", { fields: { code: result.problem } });
  const { id, name, code, active } = result.referral;
  return Response.json({ id, name, code, active, registrations: 0, stars: 0, opens: 0 });
}

/** Adds the question where people type a community's code to the form, or takes it out again. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const form = await getEditableForm((await params).id, user.id);
  if (!form) return fail(404, "This form doesn't exist.");
  const parsed = z.object({ question: z.boolean() }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "That change couldn't be read.");

  const { question } = parsed.data;
  if (hasCodeQuestion(form.doc) === question) return Response.json({ question });
  if (question && form.doc.fields.length >= MAX_FIELDS) return fail(422, `This form already has ${MAX_FIELDS} questions and blocks. Remove one, then try again.`);
  const result = await saveForm(form, user.id, { doc: withCodeQuestion(form.doc, question), version: form.version });
  if ("problem" in result) return fail(result.conflict ? 409 : 422, result.problem);
  return Response.json({ question: hasCodeQuestion(result.doc) });
}
