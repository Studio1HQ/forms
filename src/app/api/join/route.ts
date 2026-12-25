import { z } from "zod";
import { addAdmin, formByAdminToken } from "@/lib/admins";
import { getUser } from "@/lib/auth";
import { getReadableForm } from "@/lib/forms";
import { fail, isSameOrigin, readJson } from "@/lib/http";
import { joinOrg, orgByToken } from "@/lib/orgs";

/** Someone opened a form's admin link or an organization's invite link, and accepted. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const parsed = z.object({ token: z.string() }).safeParse(await readJson(request));
  const token = parsed.success ? parsed.data.token : "";
  const [form, org] = await Promise.all([formByAdminToken(token), orgByToken(token)]);
  if (!form && !org) return fail(404, "This link has stopped working. Ask for a new one.");
  const problem = org ? await joinOrg(org.id, user) : (await getReadableForm(form!.id, user.id)) ? undefined : await addAdmin(form!.id, user.id);
  return problem ? fail(422, problem) : Response.json({ url: org ? `/settings/organization?org=${org.id}` : `/forms/${form!.id}/responses` });
}
