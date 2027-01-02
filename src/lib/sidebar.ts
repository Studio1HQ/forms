import "server-only";
import { cache } from "react";
import { asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { sharedForms } from "./admins";
import { listedStatus, visibleTo } from "./forms";
import { listOrgs } from "./orgs";
import { can, type Role } from "./roles";

export type SidebarForm = { id: string; title: string; status: "draft" | "live" | "closed"; responses: number };
/** One of their own, or of an organization of theirs. */
export type ListedForm = SidebarForm & { canEdit: boolean; canDelete: boolean; /** One of the folders of its group. */ folderId: string | null; archived: boolean };
export type Folder = { id: string; name: string };
export type Group = { id: string; name: string; icon: string | null; /** Whether this person can make and change folders here. */ canEdit: boolean; folders: Folder[]; forms: ListedForm[] };
export type Sidebar = {
  /** Their own forms, then those of each organization. */
  groups: Group[];
  /** Other people's forms whose responses this person can see. */
  shared: SidebarForm[];
};

/**
 * The forms in the sidebar. Read once for each request, however many sidebars the request draws:
 * Next.js prepares the "Page not found" screen along with every page, and that screen has a sidebar too.
 */
export const loadSidebar = cache(async (userId: string): Promise<Sidebar> => {
  const { folders, forms, orgMembers } = schema;
  const db = await getDb();
  // Their own forms, and those of their organizations, viewers included.
  const visible = db
    .select({ id: forms.id, title: sql<string>`forms.doc->>'title'`, status: listedStatus, ownerId: forms.ownerId, orgId: forms.orgId, responses: forms.responses, folderId: forms.folderId, archived: sql<boolean>`forms.archived_at is not null` })
    .from(forms)
    .where(visibleTo(userId))
    .orderBy(desc(forms.updatedAt));
  const sorted = db
    .select({ id: folders.id, name: folders.name, orgId: folders.orgId })
    .from(folders)
    .where(or(eq(folders.userId, userId), inArray(folders.orgId, db.select({ id: orgMembers.orgId }).from(orgMembers).where(eq(orgMembers.userId, userId)))))
    .orderBy(asc(sql`lower(${folders.name})`), asc(folders.createdAt));
  const [rows, orgs, shared, allFolders] = await Promise.all([visible, listOrgs(userId), sharedForms(userId), sorted]);
  const foldersOf = (orgId: string | null) => allFolders.filter((folder) => folder.orgId === orgId).map(({ id, name }) => ({ id, name }));
  const list = (orgId: string | null, role?: Role) =>
    rows
      .filter((row) => row.orgId === orgId)
      .map(({ id, title, status, responses, ownerId, folderId, archived }) => ({ id, title, status, responses, folderId, archived, canEdit: ownerId === userId || can(role, "editForms"), canDelete: ownerId === userId || can(role, "manageForms") }));
  return { groups: [{ id: "", name: "Your forms", icon: null, canEdit: true, folders: foldersOf(null), forms: list(null) }, ...orgs.map(({ id, name, icon, role }) => ({ id, name, icon, canEdit: can(role, "editForms"), folders: foldersOf(id), forms: list(id, role) }))], shared };
});
