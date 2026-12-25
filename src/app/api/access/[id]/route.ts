import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { createInvite } from "@/lib/access";
import { getUser } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { fail, isSameOrigin } from "@/lib/http";
import { isMember } from "@/lib/members";

type Context = { params: Promise<{ id: string }> };

async function memberOnly(request: Request, { params }: Context) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const { id } = await params;
  return isMember(user.email) && isUuid(id) ? id : fail(404, "This request doesn't exist.");
}

/** Invites this person: returns the code for their sign-up link. */
export async function POST(request: Request, context: Context) {
  const id = await memberOnly(request, context);
  if (id instanceof Response) return id;
  const code = await createInvite(id);
  return code ? Response.json({ code }) : fail(404, "This request doesn't exist.");
}

export async function DELETE(request: Request, context: Context) {
  const id = await memberOnly(request, context);
  if (id instanceof Response) return id;
  await (await getDb()).delete(schema.accessRequests).where(eq(schema.accessRequests.id, id));
  return Response.json({ ok: true });
}
