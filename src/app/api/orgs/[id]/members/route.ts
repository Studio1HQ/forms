import { z } from "zod";
import { allow, fail, readJson } from "@/lib/http";
import { enterOrg, type OrgContext } from "@/lib/org-request";
import { addByEmail, removeInvite, removeMember, setRole } from "@/lib/orgs";
import { can, grantable, ROLES } from "@/lib/roles";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter an email address like name@example.com."));
const role = z.enum(ROLES);
const answer = (problem?: string) => (problem ? fail(422, problem) : Response.json({ ok: true }));
const OWNERS_ONLY = "Only an owner can make someone an owner.";

export async function POST(request: Request, context: OrgContext) {
  const { stop, org, user } = await enterOrg(request, context, "managePeople");
  if (stop) return stop;
  const parsed = z.object({ email, role: role.default("viewer") }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  if (!grantable(org.role).includes(parsed.data.role)) return fail(403, OWNERS_ONLY);
  if (!(await allow("org-people", user.id, 200, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  const result = await addByEmail(org.id, parsed.data.email, parsed.data.role);
  return "problem" in result ? fail(422, result.problem) : Response.json(result);
}

export async function PATCH(request: Request, context: OrgContext) {
  const { stop, org } = await enterOrg(request, context, "managePeople");
  if (stop) return stop;
  const parsed = z.object({ userId: z.uuid(), role }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose a person and a role.");
  if (!grantable(org.role).includes(parsed.data.role)) return fail(403, OWNERS_ONLY);
  return answer(await setRole(org.id, parsed.data.userId, parsed.data.role, org.role === "owner"));
}

/** Whoever manages people can remove them and take back an invite. Everyone can leave. */
export async function DELETE(request: Request, context: OrgContext) {
  const { stop, org, user } = await enterOrg(request, context);
  if (stop) return stop;
  const parsed = z.union([z.object({ userId: z.uuid() }), z.object({ email })]).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose who to remove.");
  const who = parsed.data;
  const leaving = "userId" in who && who.userId === user.id;
  if (!leaving && !can(org.role, "managePeople")) return fail(403, "Only owners and admins can do this.");
  if ("userId" in who) return answer(await removeMember(org.id, who.userId, leaving || org.role === "owner"));
  await removeInvite(org.id, who.email);
  return answer();
}
