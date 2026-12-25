import "server-only";
import { getUser } from "./auth";
import { fail, isSameOrigin } from "./http";
import { findOrg } from "./orgs";
import { can, ROLE_NAMES, ROLES, type Action } from "./roles";

export type OrgContext = { params: Promise<{ id: string }> };

/** "Only owners and admins can do this." */
const refusal = (action: Action) => {
  const names = ROLES.filter((role) => can(role, action)).map((role) => `${ROLE_NAMES[role].toLowerCase()}s`);
  return `Only ${names.join(" and ")} can do this.`;
};

/** Every request about an organization starts here. Naming an action turns away the people whose role doesn't allow it. */
export async function enterOrg(request: Request, { params }: OrgContext, action?: Action) {
  if (!isSameOrigin(request)) return { stop: fail(403, "Request blocked.") };
  const user = await getUser();
  if (!user) return { stop: fail(401, "Your session has ended. Log in again.") };
  const org = await findOrg((await params).id, user.id);
  if (!org) return { stop: fail(404, "This organization doesn't exist.") };
  if (action && !can(org.role, action)) return { stop: fail(403, refusal(action)) };
  return { org, user };
}
