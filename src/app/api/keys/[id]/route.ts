import { deleteApiKey } from "@/lib/api-keys";
import { getUser } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { fail, isSameOrigin } from "@/lib/http";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const { id } = await params;
  if (!isUuid(id)) return fail(404, "This key doesn't exist.");
  await deleteApiKey(user.id, id);
  return Response.json({ ok: true });
}
