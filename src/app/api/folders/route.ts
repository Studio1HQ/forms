import { z } from "zod";
import { getUser } from "@/lib/auth";
import { createFolder, folderName } from "@/lib/folders";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { findOrg } from "@/lib/orgs";
import { can } from "@/lib/roles";

const body = z.object({ name: folderName, /** Empty for a folder for their own forms. */ orgId: z.uuid().nullable().default(null) });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  const { name, orgId } = parsed.data;
  if (orgId && !can((await findOrg(orgId, user.id))?.role, "editForms")) return fail(403, "You can't make folders in this organization.");
  if (!(await allow("folder", user.id, 100, 3600))) return fail(429, "That's a lot of folders in one hour. Try again later.");
  const made = await createFolder(user.id, orgId, name);
  return "problem" in made ? fail(422, made.problem) : Response.json(made);
}
