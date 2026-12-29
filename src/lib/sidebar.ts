import "server-only";
import { cache } from "react";
import { desc, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { sharedForms } from "./admins";
import { listedStatus, visibleTo } from "./forms";
import { listOrgs } from "./orgs";
import { can, type Role } from "./roles";

export type SidebarForm = { id: string; title: string; status: "draft" | "live" | "closed"; responses: number };
/** One of their own, or of an organization of theirs. */
export type ListedForm = SidebarForm & { canCopy: boolean; canDelete: boolean };
export type Sidebar = {
  /** Their own forms, then those of each organization. */
  groups: { id: string; name: string; icon: string | null; forms: ListedForm[] }[];
  /** Other people's forms whose responses this person can see. */
  shared: SidebarForm[];
};

/**
 * The forms in the sidebar. Read once for each request, however many sidebars the request draws:
 * Next.js prepares the "Page not found" screen along with every page, and that screen has a sidebar too.
 */
export const loadSidebar = cache(async (userId: string): Promise<Sidebar> => {
  const { forms } = schema;
  // Their own forms, and those of their organizations, viewers included.
  const visible = (await getDb())
    .select({ id: forms.id, title: sql<string>`forms.doc->>'title'`, status: listedStatus, ownerId: forms.ownerId, orgId: forms.orgId, responses: forms.responses })
    .from(forms)
    .where(visibleTo(userId))
    .orderBy(desc(forms.updatedAt));
  const [rows, orgs, shared] = await Promise.all([visible, listOrgs(userId), sharedForms(userId)]);
  const list = (orgId: string | null, role?: Role) =>
    rows
      .filter((row) => row.orgId === orgId)
      .map(({ id, title, status, responses, ownerId }) => ({ id, title, status, responses, canCopy: ownerId === userId || can(role, "editForms"), canDelete: ownerId === userId || can(role, "manageForms") }));
  return { groups: [{ id: "", name: "Your forms", icon: null, forms: list(null) }, ...orgs.map(({ id, name, icon, role }) => ({ id, name, icon, forms: list(id, role) }))], shared };
});
