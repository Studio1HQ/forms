import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { fail, isSameOrigin } from "@/lib/http";
import { isMember } from "@/lib/members";

/** A member removes someone's request. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const { id } = await params;
  if (!isMember(user.email) || !isUuid(id)) return fail(404, "This request doesn't exist.");
  await (await getDb()).delete(schema.accessRequests).where(eq(schema.accessRequests.id, id));
  return Response.json({ ok: true });
}
