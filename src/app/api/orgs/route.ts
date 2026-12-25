import { getUser } from "@/lib/auth";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { orgName } from "@/lib/org-name";
import { createOrg } from "@/lib/orgs";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const parsed = orgName.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  if (!(await allow("orgs", user.id, 20, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  const org = await createOrg(parsed.data.name, user.id);
  return "problem" in org ? fail(422, org.problem) : Response.json(org);
}
