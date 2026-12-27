import { z } from "zod";
import { getUser } from "@/lib/auth";
import { offersEmail } from "@/lib/email";
import { statusNow } from "@/lib/form";
import { inviteTo, listInvites } from "@/lib/form-invites";
import { getEditableForm } from "@/lib/forms";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { inviteAddress, MOST_INVITES } from "@/lib/invites";
import { siteOrigin } from "@/lib/origin";
import { provenEmail } from "@/lib/orgs";

const body = z.object({ emails: z.array(inviteAddress).min(1).max(MOST_INVITES) });

/** Emails people a link to a published form. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const form = await getEditableForm((await params).id, user.id);
  if (!form) return fail(404, "This form doesn't exist.");
  if (!offersEmail()) return fail(503, "Emails are off right now. Share the form's link instead.");
  if (statusNow(form) !== "live") return fail(422, form.status === "live" ? "This form has closed. Open it again first, so people can answer it." : "Publish the form first, so people can open it.");
  if (!provenEmail(user)) return fail(403, "Confirm your email address in Settings first, then invite people.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, `Enter up to ${MOST_INVITES} email addresses.`);
  if (!(await allow("invite-tries", user.id, 60, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  const result = await inviteTo(form, user, [...new Set(parsed.data.emails)], await siteOrigin());
  if ("problem" in result) return fail(422, result.problem);
  return Response.json({ ...result, ...(await listInvites(form.id, user.id)) });
}
