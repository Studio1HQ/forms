import "server-only";
import { getUser } from "./auth";
import { offersEmail } from "./email";
import { getEditableForm } from "./forms";
import { fail, isSameOrigin } from "./http";
import { provenEmail } from "./orgs";

/** For everything about emailing the people who answered a form: the form and who is asking, or why they can't. */
export async function blastAccess(request: Request, id: string) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const form = await getEditableForm(id, user.id);
  if (!form) return fail(404, "This form doesn't exist.");
  if (!offersEmail()) return fail(503, "Emails are off right now.");
  // Replies go to this address, and the email says it is from them.
  if (!provenEmail(user)) return fail(403, "Confirm your email address in Settings first, then write to people.");
  return { form, user };
}
