import { getUser } from "@/lib/auth";
import { copyForm } from "@/lib/form-actions";
import { getReadableForm } from "@/lib/forms";
import { allow, fail, isSameOrigin } from "@/lib/http";
import { can } from "@/lib/roles";

/** Makes a copy of a form for this person. The copy of an organization's form is in the organization too. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const found = await getReadableForm((await params).id, user.id);
  if (!found?.canEdit) return fail(404, "This form doesn't exist.");
  if (!(await allow("copy", user.id, 60, 3600))) return fail(429, "That's a lot of copies in one hour. Try again later.");
  const { id } = await copyForm(found.form, user.id, can(found.role, "editForms") ? found.form.orgId : null);
  return Response.json({ id });
}
