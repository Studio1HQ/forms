import { z } from "zod";
import { addAdmin, formByAdminToken } from "@/lib/admins";
import { getUser } from "@/lib/auth";
import { fail, isSameOrigin, readJson } from "@/lib/http";

/** Someone opened a form's admin link and accepted. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const parsed = z.object({ token: z.string() }).safeParse(await readJson(request));
  const form = parsed.success ? await formByAdminToken(parsed.data.token) : null;
  if (!form) return fail(404, "This link has stopped working. Ask for a new one.");
  const problem = form.ownerId === user.id ? undefined : await addAdmin(form.id, user.id);
  return problem ? fail(422, problem) : Response.json({ id: form.id });
}
