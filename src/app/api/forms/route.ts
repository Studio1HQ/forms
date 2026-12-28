import { desc } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { AiError, editForm } from "@/lib/ai";
import { getUser } from "@/lib/auth";
import { NO_CREDITS, withCredit } from "@/lib/credits";
import { isQuestion, newField, normalizeDoc } from "@/lib/form";
import { createForm } from "@/lib/form-actions";
import { editableBy } from "@/lib/forms";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { fillIn } from "@/lib/questions";
import { TEMPLATE_LIST } from "@/lib/template-list";
import { TEMPLATES } from "@/lib/templates";

// AI can take a while to write a whole form.
export const maxDuration = 120;

const body = z.object({
  template: z.enum(TEMPLATE_LIST.map((entry) => entry.id)).optional(),
  /** What the person typed. Questions and a name it mentions are added to the template. */
  text: z.string().trim().max(8000).default(""),
  /** Let AI write the form from the text, for one credit, instead of copying a template. */
  write: z.boolean().default(false),
});

/** The forms this person can change, with their questions, to import them into another form. */
export async function GET() {
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const t = schema.forms;
  const rows = await (await getDb()).select({ id: t.id, doc: t.doc }).from(t).where(editableBy(user.id)).orderBy(desc(t.updatedAt)).limit(100);
  return Response.json(rows.map(({ id, doc }) => ({ id, title: doc.title, questions: doc.fields.filter((f) => isQuestion(f.type)) })));
}

/** Copies a ready-made form into this person's account, which costs nothing, or has AI write one. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Log in to create a form.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose one of the templates.");
  const { template, text, write } = parsed.data;
  if (write) {
    if (!text) return fail(400, "Describe the form you need.");
    if (!(await allow("ai", user.id, 40, 3600))) return fail(429, "You've reached the hourly AI limit. Try again later, or start from a template.");
    try {
      const written = await withCredit(user.id, () => editForm(text, TEMPLATES.blank.doc, user.plan));
      if (!written) return fail(402, NO_CREDITS);
      const { id } = await createForm(user.id, written.doc, written.suggestions);
      return Response.json({ id });
    } catch (error) {
      if (error instanceof AiError) return fail(502, `${error.message} No credit was used. You can also start from a template.`);
      throw error;
    }
  }
  if (!template) return fail(400, "Choose one of the templates.");
  const { doc, suggestions } = TEMPLATES[template];
  const form = await createForm(user.id, normalizeDoc(fillIn(doc, text, newField)), suggestions);
  return Response.json({ id: form.id });
}
