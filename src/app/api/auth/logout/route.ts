import { endSession } from "@/lib/auth";
import { fail, isSameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  await endSession();
  return Response.json({ ok: true });
}
