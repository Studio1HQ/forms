import { stopInvites } from "@/lib/form-invites";
import { isUuid } from "@/lib/forms";

type Context = { params: Promise<{ token: string }> };

/**
 * Email apps send this themselves when someone presses their "Unsubscribe" button, so it can't ask for a login or
 * come from this site. The token is random and only in that person's emails. The answer is the same for any token.
 */
export async function POST(_: Request, { params }: Context) {
  const { token } = await params;
  if (isUuid(token)) await stopInvites(token);
  return new Response(null, { status: 200 });
}

/** Opening the address doesn't stop anything, because email scanners open every link. The page asks first. */
export async function GET(request: Request, { params }: Context) {
  return Response.redirect(new URL(`/stop-invites/${encodeURIComponent((await params).token)}`, request.url));
}
