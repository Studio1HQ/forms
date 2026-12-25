import { getUser } from "@/lib/auth";
import { getReadableForm } from "@/lib/forms";
import { fail } from "@/lib/http";
import { glance } from "@/lib/response-rows";

/** For the menu beside the Responses tab. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const found = await getReadableForm((await params).id, user.id);
  if (!found) return fail(404, "This form doesn't exist.");
  return Response.json(await glance(found.form.id), { headers: { "cache-control": "private, no-store" } });
}
