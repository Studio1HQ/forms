import { z } from "zod";
import { fail, readJson } from "@/lib/http";
import { enterOrg, type OrgContext } from "@/lib/org-request";
import { renewInviteLink, setInviteRole } from "@/lib/orgs";
import { LINK_ROLES } from "@/lib/roles";

/** Makes a new invite link. */
export async function PUT(request: Request, context: OrgContext) {
  const { stop, org } = await enterOrg(request, context, "managePeople");
  if (stop) return stop;
  await renewInviteLink(org.id);
  return Response.json({ ok: true });
}

/** Sets the role of people who join with the link. */
export async function PATCH(request: Request, context: OrgContext) {
  const { stop, org } = await enterOrg(request, context, "managePeople");
  if (stop) return stop;
  const parsed = z.object({ role: z.enum(LINK_ROLES) }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "A link can make people viewers or editors.");
  await setInviteRole(org.id, parsed.data.role);
  return Response.json({ ok: true });
}
