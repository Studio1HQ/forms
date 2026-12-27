import "server-only";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { passOn } from "./connections";
import { sendEmail } from "./email";
import { confirmationFor, formSender, newResponse } from "./email-templates";
import { emailsOf, MOST_CONFIRMATIONS, MOST_NOTICES, type FormDoc, type StoredAnswer } from "./form";
import { ownerPlan } from "./forms";
import { allow } from "./http";
import { provenEmail } from "./orgs";
import { siteOrigin } from "./origin";
import { personOf } from "./responses";

type Form = typeof schema.forms.$inferSelect;

/**
 * To the person who answered. Anyone can type someone else's address, so each address gets only a few an hour.
 * A form, and the person who made it, get only so many a day: they choose the words, and could answer their own form.
 */
async function confirm({ id, doc, ownerId }: Form, email: string) {
  if (!emailsOf(doc).confirm || !z.email().safeParse(email).success) return;
  if (!(await allow("confirm-email", email.toLowerCase(), 5, 3600))) return;
  if (!(await allow("confirm-form", id, MOST_CONFIRMATIONS.form, 86_400)) || !(await allow("confirm-owner", ownerId, MOST_CONFIRMATIONS.owner, 86_400))) return;
  const plan = await ownerPlan(ownerId);
  await sendEmail(email, confirmationFor(doc, plan), { sender: formSender(doc, plan) });
}

/** The confirmation as it would arrive, to the person editing the form and nobody else. Says what went wrong, or "". */
export async function sendTest(doc: FormDoc, ownerId: string, user: { id: string; email: string; emailVerified: boolean }): Promise<string> {
  if (!provenEmail(user)) return "Confirm your email address first, then send yourself a test.";
  if (!(await allow("test-email", user.id, 10, 3600))) return "That was the tenth test this hour. Try again later.";
  const plan = await ownerPlan(ownerId);
  const letter = confirmationFor(doc, plan);
  const sent = await sendEmail(user.email, { ...letter, subject: `Test: ${letter.subject}` }, { sender: formSender(doc, plan), once: true });
  return sent ? "" : "The email couldn't be sent. Try again in a few minutes.";
}

/** To the person who made the form, if they asked for it. */
async function notify({ id, doc, ownerId }: Form, from: string, origin: string) {
  if (!emailsOf(doc).notify) return;
  const { users } = schema;
  const [owner] = await (await getDb()).select({ email: users.email, emailVerified: users.emailVerified }).from(users).where(eq(users.id, ownerId));
  if (!owner || !provenEmail(owner) || !(await allow("notify-email", id, MOST_NOTICES, 86_400))) return;
  await sendEmail(owner.email, newResponse({ form: doc.title, design: doc.design, from, url: `${origin}/forms/${id}/responses`, most: MOST_NOTICES }));
}

/** Everything that is sent when a response arrives, by email and to Slack and Google Sheets, after the person has their answer. One that fails doesn't stop the others. */
export async function tellAboutResponse(form: Form, response: { id: string; answers: StoredAnswer[] }) {
  const { name, email } = personOf(response.answers);
  const origin = await siteOrigin();
  after(async () => {
    const results = await Promise.allSettled([confirm(form, email), notify(form, name || email, origin), passOn(form, response, origin)]);
    for (const result of results) if (result.status === "rejected") console.error("Telling about a response failed:", result.reason);
  });
}
