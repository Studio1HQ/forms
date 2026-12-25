import { z } from "zod";
import { allow, fail, readJson } from "@/lib/http";
import { enterOrg, type OrgContext } from "@/lib/org-request";
import { addByEmail, removeInvite, removeMember, setRole } from "@/lib/orgs";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter an email address like name@example.com."));
const answer = (problem?: string) => (problem ? fail(422, problem) : Response.json({ ok: true }));

export async function POST(request: Request, context: OrgContext) {
  const { stop, org, user } = await enterOrg(request, context, "owner");
  if (stop) return stop;
  const parsed = z.object({ email }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  if (!(await allow("org-people", user.id, 200, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  const result = await addByEmail(org.id, parsed.data.email);
  return "problem" in result ? fail(422, result.problem) : Response.json(result);
}

export async function PATCH(request: Request, context: OrgContext) {
  const { stop, org } = await enterOrg(request, context, "owner");
  if (stop) return stop;
  const parsed = z.object({ userId: z.uuid(), role: z.enum(["owner", "member"]) }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose a person and a role.");
  return answer(await setRole(org.id, parsed.data.userId, parsed.data.role));
}

/** Owners can remove anyone and take back an invite. Everyone can leave. */
export async function DELETE(request: Request, context: OrgContext) {
  const { stop, org, user } = await enterOrg(request, context, "member");
  if (stop) return stop;
  const parsed = z.union([z.object({ userId: z.uuid() }), z.object({ email })]).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose who to remove.");
  const who = parsed.data;
  if (org.role !== "owner" && !("userId" in who && who.userId === user.id)) return fail(403, "Only the organization's owners can do this.");
  if ("userId" in who) return answer(await removeMember(org.id, who.userId));
  await removeInvite(org.id, who.email);
  return answer();
}
