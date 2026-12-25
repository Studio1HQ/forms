import { z } from "zod";
import { sendEmail } from "@/lib/email";
import { orgAdded, orgInvite } from "@/lib/email-templates";
import { allow, fail, readJson } from "@/lib/http";
import { enterOrg, type OrgContext } from "@/lib/org-request";
import { addByEmail, invitedRole, removeInvite, removeMember, setRole } from "@/lib/orgs";
import { siteOrigin } from "@/lib/origin";
import { can, grantable, ROLES, type Role } from "@/lib/roles";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter an email address like name@example.com."));
const role = z.enum(ROLES);
const answer = (problem?: string) => (problem ? fail(422, problem) : Response.json({ ok: true }));
const OWNERS_ONLY = "Only an owner can make someone an owner.";

type Inviter = { id: string; name: string; email: string };

/** Tells someone they were added or invited. Says whether it was sent, because the person inviting is waiting to know. */
async function tell(to: string, org: { id: string; name: string }, by: Inviter, role: Role, added: boolean) {
  // One address can't be written to over and over, and one account can't write to everyone.
  if (!(await allow("invite-email", `${org.id}|${to}`, 5, 86_400)) || !(await allow("invite-emails", by.id, 100, 86_400))) return false;
  const origin = await siteOrigin();
  const about = { org: org.name, by: by.name, role };
  const letter = added ? orgAdded({ ...about, url: `${origin}/settings/organization?org=${org.id}` }) : orgInvite({ ...about, email: to, url: `${origin}/signup` });
  return sendEmail(to, letter, { replyTo: by.email, once: true });
}

export async function POST(request: Request, context: OrgContext) {
  const { stop, org, user } = await enterOrg(request, context, "managePeople");
  if (stop) return stop;
  const parsed = z.object({ email, role: role.default("viewer") }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  if (!grantable(org.role).includes(parsed.data.role)) return fail(403, OWNERS_ONLY);
  if (!(await allow("org-people", user.id, 200, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  const result = await addByEmail(org.id, parsed.data.email, parsed.data.role);
  if ("problem" in result) return fail(422, result.problem);
  return Response.json({ ...result, emailed: await tell(parsed.data.email, org, user, parsed.data.role, result.added) });
}

/** Sends an invite again. */
export async function PUT(request: Request, context: OrgContext) {
  const { stop, org, user } = await enterOrg(request, context, "managePeople");
  if (stop) return stop;
  const parsed = z.object({ email }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  const invited = await invitedRole(org.id, parsed.data.email);
  if (!invited) return fail(404, "This email isn't invited any more.");
  if (!(await tell(parsed.data.email, org, user, invited, false))) return fail(503, "The email couldn't be sent. Try again later, or copy the invite link and send it yourself.");
  return Response.json({ ok: true });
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
  return answer(await removeInvite(org.id, who.email, org.role === "owner"));
}
