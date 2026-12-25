import "server-only";
import { cache } from "react";
import { and, asc, count, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { cleanCode, isReferralCode } from "./form";
import { planOf } from "./plans";

export const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

/** The only way owner pages load a form: someone else's form looks the same as a missing one. */
export async function getOwnedForm(id: string, ownerId: string) {
  if (!isUuid(id)) return null;
  const db = await getDb();
  const [form] = await db
    .select()
    .from(schema.forms)
    .where(and(eq(schema.forms.id, id), eq(schema.forms.ownerId, ownerId)));
  return form ?? null;
}

/** For pages about responses, which a form's admins can see too. */
export async function getReadableForm(id: string, userId: string) {
  if (!isUuid(id)) return null;
  const { forms, formAdmins } = schema;
  const [row] = await (await getDb())
    .select({ form: forms, admin: formAdmins.userId })
    .from(forms)
    .leftJoin(formAdmins, and(eq(formAdmins.formId, forms.id), eq(formAdmins.userId, userId)))
    .where(eq(forms.id, id));
  if (!row) return null;
  const owner = row.form.ownerId === userId;
  return owner || row.admin ? { form: row.form, owner } : null;
}

export const getFormBySlug = cache(async (slug: string) => {
  const db = await getDb();
  const [form] = await db.select().from(schema.forms).where(eq(schema.forms.slug, slug));
  return form ?? null;
});

export const ownerPlan = cache(async (ownerId: string) => {
  const db = await getDb();
  const [owner] = await db.select({ plan: schema.users.plan }).from(schema.users).where(eq(schema.users.id, ownerId));
  return planOf(owner?.plan ?? "free");
});

/** Finds a code that is currently accepted. */
export async function findReferral(formId: string, input: string) {
  const code = cleanCode(input);
  if (!isReferralCode(code)) return null;
  const db = await getDb();
  const t = schema.referrals;
  const [row] = await db
    .select()
    .from(t)
    .where(and(eq(t.formId, formId), eq(t.code, code), eq(t.active, true)));
  return row ?? null;
}

export async function listReferrals(formId: string) {
  const db = await getDb();
  const { referrals: r, submissions: s } = schema;
  return db
    .select({ id: r.id, name: r.name, code: r.code, active: r.active, registrations: count(s.id) })
    .from(r)
    .leftJoin(s, eq(s.referralId, r.id))
    .where(eq(r.formId, formId))
    .groupBy(r.id)
    .orderBy(asc(r.createdAt));
}
