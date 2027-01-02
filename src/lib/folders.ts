import "server-only";
import { and, count, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { isUuid } from "./forms";
import { findOrg } from "./orgs";
import { can } from "./roles";

const { folders, forms } = schema;
type Form = typeof forms.$inferSelect;

/** In one person's list, or in one organization. */
const MOST_FOLDERS = 100;

export const folderName = z.string().trim().min(1, "Enter a name.").max(60, "Use up to 60 characters.");

const listOf = (userId: string, orgId: string | null) => (orgId ? eq(folders.orgId, orgId) : eq(folders.userId, userId));

/** Makes a folder for someone's own forms, or for those of an organization. The caller checks that they may. */
export async function createFolder(userId: string, orgId: string | null, name: string) {
  const db = await getDb();
  const [{ total }] = await db.select({ total: count() }).from(folders).where(listOf(userId, orgId));
  if (total >= MOST_FOLDERS) return { problem: `You can have up to ${MOST_FOLDERS} folders here.` };
  const [folder] = await db.insert(folders).values({ name, ...(orgId ? { orgId } : { userId }) }).returning({ id: folders.id });
  return folder;
}

/** A folder this person may rename or delete: their own, or one of an organization where they can change forms. */
export async function findFolder(id: string, userId: string) {
  if (!isUuid(id)) return null;
  const [folder] = await (await getDb()).select().from(folders).where(eq(folders.id, id));
  if (!folder) return null;
  const allowed = folder.orgId ? can((await findOrg(folder.orgId, userId))?.role, "editForms") : folder.userId === userId;
  return allowed ? folder : null;
}

/**
 * Archives a form or takes it back, and moves it to a folder or out of one. It isn't an edit, so the form keeps its place
 * in the list and nobody's open editor is out of date. Returns false when the folder isn't one for this form.
 */
export async function placeForm(form: Form, { archived, folderId }: { archived?: boolean; folderId?: string | null }) {
  const db = await getDb();
  if (folderId) {
    const [folder] = await db.select({ id: folders.id }).from(folders).where(and(eq(folders.id, folderId), listOf(form.ownerId, form.orgId)));
    if (!folder) return false;
  }
  const set = { ...(archived !== undefined && { archivedAt: archived ? (form.archivedAt ?? new Date()) : null }), ...(folderId !== undefined && { folderId }) };
  // Only if it is still in the same organization, whose folders were just looked at.
  const moved = await db.update(forms).set(set).where(and(eq(forms.id, form.id), form.orgId ? eq(forms.orgId, form.orgId) : isNull(forms.orgId))).returning({ id: forms.id });
  return moved.length > 0;
}
