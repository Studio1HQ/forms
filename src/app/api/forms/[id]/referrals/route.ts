import { z } from "zod";
import { getUser } from "@/lib/auth";
import { createReferral } from "@/lib/form-actions";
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
