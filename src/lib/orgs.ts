import "server-only";
import { and, asc, count, desc, eq, isNull, ne, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { MEMBERS_ONLY, mayEnter } from "./access";
import { isUuid } from "./forms";
import { MEMBER_DOMAIN } from "./members";

const { forms, orgs, orgInvites, orgMembers, users } = schema;
const MOST_PEOPLE = 200;
const MOST_ORGS = 20;

export type Role = "owner" | "member";

/** Someone can sign up with an email that isn't theirs, unless only the team can sign up. */
const provenEmail = (user: { emailVerified: boolean }) => MEMBERS_ONLY || user.emailVerified;

export async function listOrgs(userId: string) {
  return (await getDb())
    .select({ id: orgs.id, name: orgs.name, role: orgMembers.role })
    .from(orgMembers)
    .innerJoin(orgs, eq(orgs.id, orgMembers.orgId))
    .where(eq(orgMembers.userId, userId))
    .orderBy(asc(orgMembers.createdAt));
}

/** The organization with this person's role, or null if they aren't in it. */
export async function findOrg(id: string, userId: string) {
  if (!isUuid(id)) return null;
  const [row] = await (await getDb())
    .select({ id: orgs.id, name: orgs.name, inviteToken: orgs.inviteToken, role: orgMembers.role })
    .from(orgMembers)
    .innerJoin(orgs, eq(orgs.id, orgMembers.orgId))
    .where(and(eq(orgMembers.orgId, id), eq(orgMembers.userId, userId)));
  return row ?? null;
}

export async function createOrg(name: string, userId: string) {
  if ((await listOrgs(userId)).length >= MOST_ORGS) return { problem: `You can be in up to ${MOST_ORGS} organizations.` };
  const db = await getDb();
  const [org] = await db.insert(orgs).values({ name }).returning({ id: orgs.id });
  await db.insert(orgMembers).values({ orgId: org.id, userId, role: "owner" });
  return org;
}

export async function listMembers(orgId: string) {
  return (await getDb())
    .select({ id: users.id, name: users.name, email: users.email, role: orgMembers.role })
    .from(orgMembers)
    .innerJoin(users, eq(users.id, orgMembers.userId))
    .where(eq(orgMembers.orgId, orgId))
    .orderBy(desc(orgMembers.role), asc(orgMembers.createdAt));
}

export async function listInvites(orgId: string) {
  const rows = await (await getDb()).select({ email: orgInvites.email }).from(orgInvites).where(eq(orgInvites.orgId, orgId)).orderBy(asc(orgInvites.createdAt));
  return rows.map((row) => row.email);
}

export async function listOrgForms(orgId: string) {
  return (await getDb())
    .select({ id: forms.id, title: sql<string>`forms.doc->>'title'`, status: forms.status, ownerId: forms.ownerId, owner: users.name })
    .from(forms)
    .innerJoin(users, eq(users.id, forms.ownerId))
    .where(eq(forms.orgId, orgId))
    .orderBy(desc(forms.updatedAt));
}

/** This person's own forms that aren't in this organization yet. */
export async function formsToAdd(orgId: string, userId: string) {
  return (await getDb())
    .select({ id: forms.id, title: sql<string>`forms.doc->>'title'` })
    .from(forms)
    .where(and(eq(forms.ownerId, userId), or(isNull(forms.orgId), ne(forms.orgId, orgId))))
    .orderBy(desc(forms.updatedAt));
}

async function isFull(orgId: string) {
  const db = await getDb();
  const [[members], [invites]] = await Promise.all([
    db.select({ n: count() }).from(orgMembers).where(eq(orgMembers.orgId, orgId)),
    db.select({ n: count() }).from(orgInvites).where(eq(orgInvites.orgId, orgId)),
  ]);
  return members.n + invites.n >= MOST_PEOPLE;
}
const FULL = `An organization can have up to ${MOST_PEOPLE} people.`;

/** Adds someone at once if they have an account. Otherwise they join when they first log in. */
export async function addByEmail(orgId: string, email: string): Promise<{ problem: string } | { added: boolean }> {
  if (!mayEnter(email)) return { problem: `Only @${MEMBER_DOMAIN} emails can have an account for now.` };
  if (await isFull(orgId)) return { problem: FULL };
  const db = await getDb();
  const [user] = await db.select({ id: users.id, emailVerified: users.emailVerified }).from(users).where(eq(users.email, email));
  if (user && provenEmail(user)) {
    const added = await db.insert(orgMembers).values({ orgId, userId: user.id }).onConflictDoNothing().returning({ id: orgMembers.userId });
    return added.length ? { added: true } : { problem: "This person is already in the organization." };
  }
  const invited = await db.insert(orgInvites).values({ orgId, email }).onConflictDoNothing().returning({ email: orgInvites.email });
  return invited.length ? { added: false } : { problem: "This email is already invited." };
}

/** Runs at every login: puts people in the organizations that invited their email. */
export async function claimInvites(userId: string) {
  const db = await getDb();
  const [user] = await db.select({ email: users.email, emailVerified: users.emailVerified }).from(users).where(eq(users.id, userId));
  if (!user || !provenEmail(user)) return;
  const invites = await db.select({ orgId: orgInvites.orgId }).from(orgInvites).where(eq(orgInvites.email, user.email));
  if (!invites.length) return;
  await db.insert(orgMembers).values(invites.map(({ orgId }) => ({ orgId, userId }))).onConflictDoNothing();
  await db.delete(orgInvites).where(eq(orgInvites.email, user.email));
}

export async function orgByToken(token: string) {
  if (!isUuid(token)) return null;
  const [row] = await (await getDb()).select({ id: orgs.id, name: orgs.name }).from(orgs).where(eq(orgs.inviteToken, token));
  return row ?? null;
}

/** For someone who opened the invite link. Returns a problem, or nothing once they are in. */
export async function joinOrg(orgId: string, user: { id: string; email: string }) {
  if (await findOrg(orgId, user.id)) return;
  const db = await getDb();
  // Their own invite doesn't count towards the limit.
  await db.delete(orgInvites).where(and(eq(orgInvites.orgId, orgId), eq(orgInvites.email, user.email)));
  if (await isFull(orgId)) return FULL;
  await db.insert(orgMembers).values({ orgId, userId: user.id }).onConflictDoNothing();
}

export async function renewInviteLink(orgId: string) {
  await (await getDb()).update(orgs).set({ inviteToken: sql`gen_random_uuid()` }).where(eq(orgs.id, orgId));
}

export async function removeInvite(orgId: string, email: string) {
  await (await getDb()).delete(orgInvites).where(and(eq(orgInvites.orgId, orgId), eq(orgInvites.email, email)));
  // Whoever has the link could still come in with it.
  await renewInviteLink(orgId);
}

/** An organization always keeps an owner. */
const leavesAnOwner = (orgId: string, userId: string) =>
  sql`exists (select 1 from org_members o where o.org_id = ${orgId} and o.role = 'owner' and o.user_id <> ${userId})`;
const LAST_OWNER = "Make someone else an owner first.";

export async function setRole(orgId: string, userId: string, role: Role) {
  const changed = await (await getDb())
    .update(orgMembers)
    .set({ role })
    .where(and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, userId), role === "owner" ? undefined : leavesAnOwner(orgId, userId)))
    .returning({ id: orgMembers.userId });
  return changed.length ? undefined : LAST_OWNER;
}

/** People take the forms they made with them. */
export async function removeMember(orgId: string, userId: string) {
  const db = await getDb();
  const gone = await db
    .delete(orgMembers)
    .where(and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, userId), leavesAnOwner(orgId, userId)))
    .returning({ id: orgMembers.userId });
  if (!gone.length) return LAST_OWNER;
  await db.update(forms).set({ orgId: null }).where(and(eq(forms.orgId, orgId), eq(forms.ownerId, userId)));
  await renewInviteLink(orgId);
}
