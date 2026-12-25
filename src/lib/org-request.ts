import "server-only";
import { getUser } from "./auth";
import { fail, isSameOrigin } from "./http";
import { findOrg } from "./orgs";

export type OrgContext = { params: Promise<{ id: string }> };

/** Every request about an organization starts here. "owner" turns away people who are only members. */
export async function enterOrg(request: Request, { params }: OrgContext, needs: "member" | "owner") {
  if (!isSameOrigin(request)) return { stop: fail(403, "Request blocked.") };
  const user = await getUser();
  if (!user) return { stop: fail(401, "Your session has ended. Log in again.") };
  const org = await findOrg((await params).id, user.id);
  if (!org) return { stop: fail(404, "This organization doesn't exist.") };
  if (needs === "owner" && org.role !== "owner") return { stop: fail(403, "Only the organization's owners can do this.") };
  return { org, user };
}
