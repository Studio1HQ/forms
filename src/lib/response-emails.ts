import "server-only";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { sendEmail } from "./email";
import { confirmation, newResponse } from "./email-templates";
import { emailsOf, MOST_CONFIRMATIONS, MOST_NOTICES, type StoredAnswer } from "./form";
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
  const { unbranded, doneLink } = await ownerPlan(ownerId);
  const letter = confirmation({ form: doc.title, title: doc.successTitle, message: doc.successMessage, link: doneLink ? doc.doneLink : undefined, design: doc.design, branded: !unbranded });
  await sendEmail(email, letter, { sender: unbranded ? doc.title : undefined });
}

/** To the person who made the form, if they asked for it. */
async function notify({ id, doc, ownerId }: Form, from: string, origin: string) {
  if (!emailsOf(doc).notify) return;
  const { users } = schema;
  const [owner] = await (await getDb()).select({ email: users.email, emailVerified: users.emailVerified }).from(users).where(eq(users.id, ownerId));
  if (!owner || !provenEmail(owner) || !(await allow("notify-email", id, MOST_NOTICES, 86_400))) return;
  await sendEmail(owner.email, newResponse({ form: doc.title, design: doc.design, from, url: `${origin}/forms/${id}/responses`, most: MOST_NOTICES }));
}

/** Everything that is emailed when a response arrives, after the person has their answer. */
export async function emailAboutResponse(form: Form, answers: StoredAnswer[]) {
  const { name, email } = personOf(answers);
  const origin = await siteOrigin();
  after(async () => {
    const results = await Promise.allSettled([confirm(form, email), notify(form, name || email, origin)]);
    for (const result of results) if (result.status === "rejected") console.error("Emailing about a response failed:", result.reason);
  });
}
