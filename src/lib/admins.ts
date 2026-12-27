import "server-only";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isUuid, listedStatus, notVisibleTo } from "./forms";

const { forms, formAdmins, users } = schema;
const MOST = 50;

export async function listAdmins(formId: string) {
  return (await getDb())
    .select({ id: users.id, name: users.name, email: users.email })
    .from(formAdmins)
    .innerJoin(users, eq(users.id, formAdmins.userId))
    .where(eq(formAdmins.formId, formId))
    .orderBy(asc(formAdmins.createdAt));
}

/** Other people's forms, outside this person's organizations, that they can see the responses of. */
export async function sharedForms(userId: string) {
  return (await getDb())
    .select({ id: forms.id, title: sql<string>`forms.doc->>'title'`, status: listedStatus, responses: forms.responses })
    .from(formAdmins)
    .innerJoin(forms, eq(forms.id, formAdmins.formId))
    .where(and(eq(formAdmins.userId, userId), notVisibleTo(userId)))
    .orderBy(desc(forms.updatedAt));
}

/** Returns a problem, or nothing once the person is one of the form's viewers. The code and the database call them admins. */
export async function addAdmin(formId: string, userId: string) {
  const db = await getDb();
  const [{ total }] = await db.select({ total: count() }).from(formAdmins).where(eq(formAdmins.formId, formId));
  if (total >= MOST) return `A form can have up to ${MOST} viewers.`;
  await db.insert(formAdmins).values({ formId, userId }).onConflictDoNothing();
}

/** Stops the old admin link and returns the secret of the new one. */
export async function renewAdminLink(formId: string) {
  const [row] = await (await getDb())
    .update(forms)
    .set({ adminToken: sql`gen_random_uuid()` })
    .where(eq(forms.id, formId))
    .returning({ token: forms.adminToken });
  return row.token;
}

/** Also renews the link, or the person could come straight back with the one they have. */
export async function removeAdmin(formId: string, userId: string) {
  await (await getDb()).delete(formAdmins).where(and(eq(formAdmins.formId, formId), eq(formAdmins.userId, userId)));
  return renewAdminLink(formId);
}

export async function formByAdminToken(token: string) {
  if (!isUuid(token)) return null;
  const [row] = await (await getDb())
    .select({ id: forms.id, doc: forms.doc, ownerId: forms.ownerId, owner: users.name })
    .from(forms)
    .innerJoin(users, eq(users.id, forms.ownerId))
    .where(eq(forms.adminToken, token));
  return row ?? null;
}
