import { enterOrg, type OrgContext } from "@/lib/org-request";
import { renewInviteLink } from "@/lib/orgs";

/** Makes a new invite link. */
export async function PUT(request: Request, context: OrgContext) {
  const { stop, org } = await enterOrg(request, context, "owner");
  if (stop) return stop;
  await renewInviteLink(org.id);
  return Response.json({ ok: true });
}
