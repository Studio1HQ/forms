import "server-only";
import { and, asc, count, desc, eq, inArray, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { getDb, schema } from "@/db";
import { MEMBERS_ONLY, mayEnter } from "./access";
import { isUuid, listedStatus } from "./forms";
import { MEMBER_DOMAIN } from "./members";
import { can, type LinkRole, type Role } from "./roles";

const { forms, orgs, orgIcons, orgInvites, orgMembers, users } = schema;
const MOST_PEOPLE = 200;
const MOST_ORGS = 20;

/** Someone can sign up with an email that isn't theirs, unless only the team can sign up. */
export const provenEmail = (user: { emailVerified: boolean }) => MEMBERS_ONLY || user.emailVerified;

let iconTable = false;

/**
 * Whether the database has its table for icons. Pages work without it, so they open before "npm run db:migrate" has run.
 * Looking the table up by name is not an error when it isn't there, as reading it would be.
 */
export const canKeepIcons = cache(async () => {
  if (!iconTable) {
    const [row] = await (await getDb()).select({ found: sql<boolean>`to_regclass('org_icons') is not null` }).from(sql`(select 1) as one`);
    iconTable = row.found;
  }
  return iconTable;
});

/** The ids of organizations' icons, by organization. */
async function iconIds(which: SQL) {
  if (!(await canKeepIcons())) return new Map<string, string>();
  const rows = await (await getDb()).select({ orgId: orgIcons.orgId, id: orgIcons.id }).from(orgIcons).where(which);
  return new Map(rows.map((row) => [row.orgId, row.id]));
}

export async function listOrgs(userId: string) {
  const db = await getDb();
  const mine = eq(orgMembers.userId, userId);
  const [rows, icons] = await Promise.all([
    db.select({ id: orgs.id, name: orgs.name, role: orgMembers.role }).from(orgMembers).innerJoin(orgs, eq(orgs.id, orgMembers.orgId)).where(mine).orderBy(asc(orgMembers.createdAt)),
    iconIds(inArray(orgIcons.orgId, db.select({ id: orgMembers.orgId }).from(orgMembers).where(mine))),
  ]);
  return rows.map((org) => ({ ...org, icon: icons.get(org.id) ?? null }));
}

/** The organization with this person's role, or null if they aren't in it. */
export async function findOrg(id: string, userId: string) {
  if (!isUuid(id)) return null;
  const [row] = await (await getDb())
    .select({ id: orgs.id, name: orgs.name, inviteToken: orgs.inviteToken, inviteRole: orgs.inviteRole, role: orgMembers.role })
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

/** Gives the organization this icon, a JPEG, or none. */
export async function setIcon(orgId: string, jpeg: Buffer | null) {
  const db = await getDb();
  if (!jpeg) return void (await db.delete(orgIcons).where(eq(orgIcons.orgId, orgId)));
  const icon = { id: sql`gen_random_uuid()`, jpeg: jpeg.toString("base64") };
  await db.insert(orgIcons).values({ orgId, ...icon }).onConflictDoUpdate({ target: orgIcons.orgId, set: icon });
}

export async function readIcon(iconId: string) {
  if (!isUuid(iconId)) return null;
  const [row] = await (await getDb()).select({ jpeg: orgIcons.jpeg }).from(orgIcons).where(eq(orgIcons.id, iconId));
  return row ? Buffer.from(row.jpeg, "base64") : null;
}

export async function listMembers(orgId: string) {
  return (await getDb())
    .select({ id: users.id, name: users.name, email: users.email, role: orgMembers.role })
    .from(orgMembers)
    .innerJoin(users, eq(users.id, orgMembers.userId))
    .where(eq(orgMembers.orgId, orgId))
    .orderBy(sql`array_position(array['owner', 'admin', 'editor', 'viewer'], ${orgMembers.role})`, asc(orgMembers.createdAt));
}

export async function listInvites(orgId: string) {
  return (await getDb()).select({ email: orgInvites.email, role: orgInvites.role }).from(orgInvites).where(eq(orgInvites.orgId, orgId)).orderBy(asc(orgInvites.createdAt));
}

/** The role an invited email was given, or null if it isn't invited. */
export async function invitedRole(orgId: string, email: string) {
  const [row] = await (await getDb()).select({ role: orgInvites.role }).from(orgInvites).where(and(eq(orgInvites.orgId, orgId), eq(orgInvites.email, email)));
  return row?.role ?? null;
}

export async function listOrgForms(orgId: string) {
  return (await getDb())
    .select({ id: forms.id, title: sql<string>`forms.doc->>'title'`, status: listedStatus, responses: forms.responses, ownerId: forms.ownerId, owner: users.name })
    .from(forms)
    .innerJoin(users, eq(users.id, forms.ownerId))
    .where(eq(forms.orgId, orgId))
    .orderBy(desc(forms.updatedAt));
}

/** This person's own forms that aren't in this organization yet. */
export async function formsToAdd(orgId: string, userId: string) {
  return (await getDb())
    .select({ id: forms.id, title: sql<string>`forms.doc->>'title'`, status: listedStatus, responses: forms.responses })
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

/** Adds someone at once if they have an account. Otherwise they join, with this role, when they first log in. */
export async function addByEmail(orgId: string, email: string, role: Role): Promise<{ problem: string } | { added: boolean }> {
  if (!mayEnter(email)) return { problem: `Only @${MEMBER_DOMAIN} emails can have an account for now.` };
  if (await isFull(orgId)) return { problem: FULL };
  const db = await getDb();
  const [user] = await db.select({ id: users.id, emailVerified: users.emailVerified }).from(users).where(eq(users.email, email));
  if (user && provenEmail(user)) {
    const added = await db.insert(orgMembers).values({ orgId, userId: user.id, role }).onConflictDoNothing().returning({ id: orgMembers.userId });
    return added.length ? { added: true } : { problem: "This person is already in the organization." };
  }
  const invited = await db.insert(orgInvites).values({ orgId, email, role }).onConflictDoNothing().returning({ email: orgInvites.email });
  return invited.length ? { added: false } : { problem: "This email is already invited." };
}

/** Runs at every login: puts people in the organizations that invited their email, with the role each one chose. */
export async function claimInvites(userId: string) {
  const db = await getDb();
  const [user] = await db.select({ email: users.email, emailVerified: users.emailVerified }).from(users).where(eq(users.id, userId));
  if (!user || !provenEmail(user)) return;
  const invites = await db.select({ orgId: orgInvites.orgId, role: orgInvites.role }).from(orgInvites).where(eq(orgInvites.email, user.email));
  if (!invites.length) return;
  await db.insert(orgMembers).values(invites.map(({ orgId, role }) => ({ orgId, userId, role }))).onConflictDoNothing();
  await db.delete(orgInvites).where(eq(orgInvites.email, user.email));
}

export async function orgByToken(token: string) {
  if (!isUuid(token)) return null;
  const [row] = await (await getDb()).select({ id: orgs.id, name: orgs.name }).from(orgs).where(eq(orgs.inviteToken, token));
  return row ? { ...row, icon: (await iconIds(eq(orgIcons.orgId, row.id))).get(row.id) ?? null } : null;
}

/**
 * For someone who opened the invite link. Returns a problem, or nothing once they are in.
 * They get the role the link gives. An invite sent to their email can give more, but only once the email is proven
 * to be theirs: anyone can sign up with an email that was invited as an admin.
 */
export async function joinOrg(orgId: string, user: { id: string }) {
  if (await findOrg(orgId, user.id)) return;
  const db = await getDb();
  const [account] = await db.select({ email: users.email, emailVerified: users.emailVerified }).from(users).where(eq(users.id, user.id));
  if (!account) return "Your session has ended. Log in again.";
  // Their own invite doesn't count towards the limit. An unproven email leaves the invite for its real owner.
  const [invite] = provenEmail(account)
    ? await db.delete(orgInvites).where(and(eq(orgInvites.orgId, orgId), eq(orgInvites.email, account.email))).returning({ role: orgInvites.role })
    : [];
  if (await isFull(orgId)) return FULL;
  const [org] = await db.select({ role: orgs.inviteRole }).from(orgs).where(eq(orgs.id, orgId));
  await db.insert(orgMembers).values({ orgId, userId: user.id, role: invite?.role ?? org.role }).onConflictDoNothing();
}

export async function renewInviteLink(orgId: string) {
  await (await getDb()).update(orgs).set({ inviteToken: sql`gen_random_uuid()` }).where(eq(orgs.id, orgId));
}

/** The role of people who join by link from now on. */
export async function setInviteRole(orgId: string, role: LinkRole) {
  await (await getDb()).update(orgs).set({ inviteRole: role }).where(eq(orgs.id, orgId));
}

/** An admin can't take back an invite to be an owner: "byOwner" is false for them. Returns a problem, or nothing. */
export async function removeInvite(orgId: string, email: string, byOwner: boolean) {
  const db = await getDb();
  const theirs = and(eq(orgInvites.orgId, orgId), eq(orgInvites.email, email));
  const gone = await db.delete(orgInvites).where(and(theirs, byOwner ? undefined : ne(orgInvites.role, "owner"))).returning({ email: orgInvites.email });
  if (!gone.length) return (await db.select({ email: orgInvites.email }).from(orgInvites).where(theirs)).length ? NOT_THEIRS : undefined;
  // Whoever has the link could still come in with it.
  await renewInviteLink(orgId);
}

const NOT_THEIRS = "Only an owner can change an owner.";

/** An organization always keeps an owner. */
const leavesAnOwner = (orgId: string, userId: string) =>
  sql`exists (select 1 from org_members o where o.org_id = ${orgId} and o.role = 'owner' and o.user_id <> ${userId})`;
const LAST_OWNER = "Make someone else an owner first.";

/** An admin can't touch an owner: "byOwner" is false for them. Returns a problem, or nothing once it is done. */
export async function setRole(orgId: string, userId: string, role: Role, byOwner: boolean) {
  const db = await getDb();
  const them = and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, userId));
  const [before] = await db.select({ role: orgMembers.role }).from(orgMembers).where(them);
  if (!before) return "This person isn't in the organization.";
  // The update checks both rules itself, so a role that changes in between can't slip past them.
  const changed = await db
    .update(orgMembers)
    .set({ role })
    .where(and(them, role === "owner" ? undefined : leavesAnOwner(orgId, userId), byOwner ? undefined : ne(orgMembers.role, "owner")))
    .returning({ id: orgMembers.userId });
  if (!changed.length) {
    const [still] = await db.select({ role: orgMembers.role }).from(orgMembers).where(them);
    return still?.role === "owner" && !byOwner ? NOT_THEIRS : LAST_OWNER;
  }
  // Someone who managed people has seen the invite link. Once they no longer do, it stops working.
  if (can(before.role, "managePeople") && !can(role, "managePeople")) await renewInviteLink(orgId);
}

/** People take the forms they made with them. "byOwner" is also true for someone who is leaving. */
export async function removeMember(orgId: string, userId: string, byOwner: boolean) {
  const db = await getDb();
  const gone = await db
    .delete(orgMembers)
    .where(and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, userId), leavesAnOwner(orgId, userId), byOwner ? undefined : ne(orgMembers.role, "owner")))
    .returning({ id: orgMembers.userId });
  if (!gone.length) {
    const [still] = await db.select({ role: orgMembers.role }).from(orgMembers).where(and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, userId)));
    return still?.role === "owner" && !byOwner ? NOT_THEIRS : LAST_OWNER;
  }
  await db.update(forms).set({ orgId: null, folderId: null }).where(and(eq(forms.orgId, orgId), eq(forms.ownerId, userId)));
  await renewInviteLink(orgId);
}
