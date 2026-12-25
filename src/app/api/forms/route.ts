import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { AiError, writeForm } from "@/lib/ai";
import { getUser } from "@/lib/auth";
import { NO_CREDITS, withCredit } from "@/lib/credits";
import { isQuestion } from "@/lib/form";
import { createForm } from "@/lib/form-actions";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { TEMPLATES, type TemplateId } from "@/lib/templates";

export const maxDuration = 120;

const body = z.union([
  z.object({ prompt: z.string().trim().min(1).max(8000) }),
  z.object({ template: z.enum(Object.keys(TEMPLATES) as [TemplateId, ...TemplateId[]]) }),
]);

/** This person's forms with their questions, to import them into another form. */
export async function GET() {
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const t = schema.forms;
  const rows = await (await getDb()).select({ id: t.id, doc: t.doc }).from(t).where(eq(t.ownerId, user.id)).orderBy(desc(t.updatedAt)).limit(100);
  return Response.json(rows.map(({ id, doc }) => ({ id, title: doc.title, questions: doc.fields.filter((f) => isQuestion(f.type)) })));
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Log in to create a form.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Describe the form in up to 8,000 characters.");

  let created: Awaited<ReturnType<typeof writeForm>>;
  if ("template" in parsed.data) {
    created = TEMPLATES[parsed.data.template];
  } else {
    if (!(await allow("ai", user.id, 40, 3600))) return fail(429, "You've reached the hourly AI limit. Try again later.");
    try {
      const { prompt } = parsed.data;
      const written = await withCredit(user.id, () => writeForm(prompt));
      if (!written) return fail(402, NO_CREDITS);
      created = written;
    } catch (error) {
      if (error instanceof AiError) return fail(502, error.message);
      throw error;
    }
  }

  const form = await createForm(user.id, created.doc, created.suggestions);
  return Response.json({ id: form.id });
}
