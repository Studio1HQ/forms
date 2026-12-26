import "server-only";
import { createHash } from "node:crypto";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { sendEmails } from "./email";
import { formInvite, formSender } from "./email-templates";
import { ownerPlan } from "./forms";
import { giveBack, take, taken } from "./http";
import { MOST_INVITES } from "./invites";

const { formInvites, invitees } = schema;
const WEEK = 7 * 86_400;
/** However many people invite someone, they get only so many of these emails a week. Counted apart from the forms, so deleting one doesn't start it again. */
const MOST_PER_ADDRESS = 5;

type Form = typeof schema.forms.$inferSelect;
const hashOf = (email: string) => createHash("sha256").update(email).digest("hex");

/** Who was invited to a form, and how many more people this account can invite, until when. */
export async function listInvites(formId: string, userId: string) {
  const db = await getDb();
  const [people, week] = await Promise.all([
    db.select({ email: formInvites.email, at: formInvites.createdAt }).from(formInvites).where(eq(formInvites.formId, formId)).orderBy(desc(formInvites.createdAt), formInvites.email).limit(1000),
    taken("form-invites", userId),
  ]);
  return { people: people.map(({ email, at }) => ({ email, at: at.toISOString() })), left: Math.max(0, MOST_INVITES - week.count), until: week.resetAt?.toISOString() ?? null };
}
export type Invites = Awaited<ReturnType<typeof listInvites>>;

/**
 * Emails people a link to a form. Skips those who were invited to it before, who asked not to be invited,
 * or who got enough invites this week. Only people who are emailed count towards the week's limit.
 */
export async function inviteTo(form: Form, by: { id: string; name: string; email: string }, emails: string[], origin: string): Promise<{ problem: string } | { sent: number; skipped: number }> {
  const db = await getDb();
  const [before, known] = await Promise.all([
    db.select({ email: formInvites.email }).from(formInvites).where(and(eq(formInvites.formId, form.id), inArray(formInvites.email, emails))),
    // Setting the hash to itself makes Postgres return the people it knows already as well.
    db.insert(invitees).values(emails.map((email) => ({ hash: hashOf(email) }))).onConflictDoUpdate({ target: invitees.hash, set: { hash: sql`excluded.hash` } }).returning(),
  ]);
  const people = new Map(known.map((person) => [person.hash, person]));
  const not = new Set(before.map(({ email }) => email));
  const fresh = emails.filter((email) => !not.has(email) && !people.get(hashOf(email))?.stoppedAt);
  const open = (await Promise.all(fresh.map(async (email) => ((await take("invite-address", email, 1, MOST_PER_ADDRESS, WEEK)) ? [email] : [])))).flat();
  const uncount = (unsent: string[]) => Promise.all(unsent.map((email) => giveBack("invite-address", email, 1)));
  if (!open.length) return { sent: 0, skipped: emails.length };
  if (!(await take("form-invites", by.id, open.length, MOST_INVITES, WEEK))) {
    await uncount(open);
    return { problem: `You can invite ${MOST_INVITES} people a week, and this would be more. Take some addresses out.` };
  }

  // Two requests at once can't both email the same person: only one of them adds the row.
  const added = await db.insert(formInvites).values(open.map((email) => ({ formId: form.id, email }))).onConflictDoNothing().returning({ email: formInvites.email });
  const plan = await ownerPlan(form.ownerId);
  const letters = added.map(({ email }) => ({
    to: email,
    email: formInvite({ form: form.doc.title, design: form.doc.design, by: by.name, from: by.email, branded: !plan.unbranded, url: `${origin}/f/${form.slug}?utm_source=invite&utm_medium=email`, origin, token: people.get(hashOf(email))!.token }),
  }));
  const sent = !letters.length || (await sendEmails(letters, { replyTo: by.email, sender: formSender(form.doc, plan) }));
  if (!sent) await db.delete(formInvites).where(and(eq(formInvites.formId, form.id), inArray(formInvites.email, added.map(({ email }) => email))));
  const emailed = new Set(sent ? added.map(({ email }) => email) : []);
  const unsent = open.filter((email) => !emailed.has(email));
  if (unsent.length) await Promise.all([giveBack("form-invites", by.id, unsent.length), uncount(unsent)]);
  return sent ? { sent: added.length, skipped: emails.length - added.length } : { problem: "The invites couldn't be sent. Try again in a few minutes." };
}

/** Someone who got an invite doesn't want more, from anyone. The link in it holds the token. */
export async function stopInvites(token: string) {
  await (await getDb()).update(invitees).set({ stoppedAt: sql`now()` }).where(and(eq(invitees.token, token), isNull(invitees.stoppedAt)));
}
