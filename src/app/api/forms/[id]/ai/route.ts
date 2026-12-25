import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { AiError, editForm } from "@/lib/ai";
import { getUser } from "@/lib/auth";
import { NO_CREDITS, withCredit } from "@/lib/credits";
import { formDocSchema } from "@/lib/form";
import { getEditableForm } from "@/lib/forms";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";

export const maxDuration = 120;

const body = z.object({ instruction: z.string().trim().min(1).max(4000), doc: formDocSchema });

/** Returns the edited form without saving it: the editor saves it like any other edit, and can undo it. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const form = await getEditableForm((await params).id, user.id);
  if (!form) return fail(404, "This form doesn't exist.");
  const parsed = body.safeParse(await readJson(request, 1_000_000));
  if (!parsed.success) return fail(400, "Describe the change in up to 4,000 characters.");
  if (!(await allow("ai", user.id, 40, 3600))) return fail(429, "You've reached the hourly AI limit. Try again later.");
  try {
    const { instruction, doc } = parsed.data;
    const result = await withCredit(user.id, () => editForm(instruction, doc, user.plan));
    if (!result) return fail(402, NO_CREDITS);
    const db = await getDb();
    await db.update(schema.forms).set({ suggestions: result.suggestions }).where(eq(schema.forms.id, form.id));
    return Response.json(result);
  } catch (error) {
    if (error instanceof AiError) return fail(502, error.message);
    throw error;
  }
}
