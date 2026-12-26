import { z } from "zod";
import { getUser } from "@/lib/auth";
import { formDocSchema, normalizeDoc } from "@/lib/form";
import { getEditableForm } from "@/lib/forms";
import { fail, isSameOrigin, readJson } from "@/lib/http";
import { sendTest } from "@/lib/response-emails";

const body = z.object({ doc: formDocSchema });

/** Sends the confirmation, as it is being written, to the person writing it. The address is always their own. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const form = await getEditableForm((await params).id, user.id);
  if (!form) return fail(404, "This form doesn't exist.");
  const parsed = body.safeParse(await readJson(request, 1_000_000));
  if (!parsed.success) return fail(400, "Some of the text is too long. Shorten it and try again.");
  const problem = await sendTest(normalizeDoc(parsed.data.doc), form.ownerId, user);
  return problem ? fail(422, problem) : Response.json({ to: user.email });
}
