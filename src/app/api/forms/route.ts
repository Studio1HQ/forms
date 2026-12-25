import { desc } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { isQuestion, newField, normalizeDoc } from "@/lib/form";
import { createForm } from "@/lib/form-actions";
import { editableBy } from "@/lib/forms";
import { fail, isSameOrigin, readJson } from "@/lib/http";
import { fillIn } from "@/lib/questions";
import { TEMPLATE_LIST } from "@/lib/template-list";
import { TEMPLATES } from "@/lib/templates";

const body = z.object({
  template: z.enum(TEMPLATE_LIST.map((entry) => entry.id)),
  /** What the person typed. Questions and a name it mentions are added to the template. */
  text: z.string().trim().max(8000).default(""),
});

/** The forms this person can change, with their questions, to import them into another form. */
export async function GET() {
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const t = schema.forms;
  const rows = await (await getDb()).select({ id: t.id, doc: t.doc }).from(t).where(editableBy(user.id)).orderBy(desc(t.updatedAt)).limit(100);
  return Response.json(rows.map(({ id, doc }) => ({ id, title: doc.title, questions: doc.fields.filter((f) => isQuestion(f.type)) })));
}

/** Copies a ready-made form into this person's account. AI only changes forms that already exist. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Log in to create a form.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose one of the templates.");
  const { template, text } = parsed.data;
  const { doc, suggestions } = TEMPLATES[template];
  const form = await createForm(user.id, normalizeDoc(fillIn(doc, text, newField)), suggestions);
  return Response.json({ id: form.id });
}
