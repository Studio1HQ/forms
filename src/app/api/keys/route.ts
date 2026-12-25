import { createApiKey } from "@/lib/api-keys";
import { getUser } from "@/lib/auth";
import { fail, isSameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const created = await createApiKey(user.id);
  return created ? Response.json(created) : fail(422, "You can have up to 20 keys. Delete one you no longer use.");
}
