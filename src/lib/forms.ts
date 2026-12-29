import "server-only";
import { cache } from "react";
import { and, asc, count, eq, isNotNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isReferralCode, readCode } from "./form";
import { currentPlan, planOf } from "./plans";
import { can, EDITING_ROLES, type Role } from "./roles";

export const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

type Row = { form: typeof schema.forms.$inferSelect; admins: string[]; org: string | null; members: { id: string; role: Role }[] };

/** A form with everyone who may open it. Whoever calls this decides who may see it. */
export const loadForm = cache(async (id: string): Promise<Row | null> => {
  if (!isUuid(id)) return null;
  const { forms } = schema;
  const [row] = await (await getDb())
    .select({
      form: forms,
      admins: sql<Row["admins"]>`(select coalesce(json_agg(a.user_id), '[]'::json) from form_admins a where a.form_id = forms.id)`,
      org: sql<Row["org"]>`(select o.name from orgs o where o.id = forms.org_id)`,
      members: sql<Row["members"]>`(select coalesce(json_agg(json_build_object('id', m.user_id, 'role', m.role)), '[]'::json) from org_members m where m.org_id = forms.org_id)`,
    })
    .from(forms)
    .where(eq(forms.id, id));
  return row ?? null;
});

/**
 * What this person may do with a form. Null means that for them it doesn't exist.
 * Whoever made it can do everything. In its organization, lib/roles.ts decides. A form's own viewers only see responses.
 */
export function accessTo(row: Row | null, userId: string) {
  if (!row) return null;
  const own = row.form.ownerId === userId;
  const role = row.members.find((member) => member.id === userId)?.role;
  if (!own && !can(role, "seeForms") && !row.admins.includes(userId)) return null;
  return { form: row.form, org: row.org, role, own, canEdit: own || can(role, "editForms"), canDelete: own || can(role, "manageForms") };
}

/** For anything about responses, which a form's admins can see too. */
export const getReadableForm = async (id: string, userId: string) => accessTo(await loadForm(id), userId);

/** For changes: whoever made the form, and everyone in its organization. */
export async function getEditableForm(id: string, userId: string) {
  const found = await getReadableForm(id, userId);
  return found?.canEdit ? found.form : null;
}

const orgsOf = (userId: string, editing: boolean) =>
  sql`select m.org_id from org_members m where m.user_id = ${userId}${editing ? sql` and m.role in (${sql.join(EDITING_ROLES.map((role) => sql`${role}`), sql`, `)})` : sql``}`;

/**
 * Matches the forms this person can change: their own, and those of the organizations where their role allows it.
 * Written so that Postgres finds them through the indexes on owner_id and org_id, instead of reading every form on the site.
 */
export const editableBy = (userId: string) => sql`(forms.owner_id = ${userId} or forms.org_id = any (array(${orgsOf(userId, true)})))`;

/**
 * Matches the forms this person can open: the same, and those of the organizations where they are a viewer.
 * For other people's forms in no organization it is null, not false, so the opposite is notVisibleTo.
 */
export const visibleTo = (userId: string) => sql`(forms.owner_id = ${userId} or forms.org_id = any (array(${orgsOf(userId, false)})))`;

export const notVisibleTo = (userId: string) => sql`(${visibleTo(userId)} is not true)`;

/** The status of a form in a list, which doesn't load the whole form. It says the same as statusNow in lib/form.ts, and a date it can't read doesn't count. */
export const listedStatus = sql<"draft" | "live" | "closed">`case when forms.status = 'live' and (case when forms.doc->'closes'->>'at' ~ '^[0-9]{4}-' then (forms.doc->'closes'->>'at')::timestamptz end <= now() or forms.responses >= (forms.doc->'closes'->>'after')::int) then 'closed' else forms.status end`;

export const getFormBySlug = cache(async (slug: string) => {
  const db = await getDb();
  const [form] = await db.select().from(schema.forms).where(eq(schema.forms.slug, slug));
  return form ?? null;
});

export const ownerPlan = cache(async (ownerId: string) => {
  const db = await getDb();
  const { plan, planUntil, creditsResetAt } = schema.users;
  const [owner] = await db.select({ plan, planUntil, creditsResetAt }).from(schema.users).where(eq(schema.users.id, ownerId));
  // Their plan may have run out since they last opened One Forms.
  return owner ? currentPlan(owner) : planOf("free");
});

/** Finds a code that is currently accepted. */
export async function findReferral(formId: string, input: string) {
  const code = readCode(input);
  if (!isReferralCode(code)) return null;
  const db = await getDb();
  const t = schema.referrals;
  const [row] = await db
    .select()
    .from(t)
    .where(and(eq(t.formId, formId), eq(t.code, code), eq(t.active, true)));
  return row ?? null;
}

/** A form's codes, oldest first, each with what it brought. */
export async function listReferrals(formId: string) {
  const db = await getDb();
  const { referrals: r, submissions: s, views: v } = schema;
  // Each table is counted once for the whole form. Counting again for every code took seconds on a form with hundreds of codes.
  const [codes, sent, opened] = await Promise.all([
    db.select({ id: r.id, name: r.name, code: r.code, active: r.active }).from(r).where(eq(r.formId, formId)).orderBy(asc(r.createdAt)),
    /** Registrations with a confirmed GitHub star: only those have a dedupeKey. */
    db.select({ id: s.referralId, registrations: count(), stars: count(s.dedupeKey) }).from(s).where(and(eq(s.formId, formId), isNotNull(s.referralId))).groupBy(s.referralId),
    /** How often the code's link was opened. */
    db.select({ id: v.referralId, opens: count() }).from(v).where(and(eq(v.formId, formId), isNotNull(v.referralId))).groupBy(v.referralId),
  ]);
  const sentBy = new Map(sent.map((row) => [row.id, row]));
  const opensOf = new Map(opened.map((row) => [row.id, row.opens]));
  return codes.map((code) => ({ ...code, registrations: sentBy.get(code.id)?.registrations ?? 0, stars: sentBy.get(code.id)?.stars ?? 0, opens: opensOf.get(code.id) ?? 0 }));
}
