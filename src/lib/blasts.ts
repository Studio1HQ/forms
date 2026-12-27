import "server-only";
import { createHash } from "node:crypto";
import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { addressesOf, audienceName, choicesOf, mostADay, type Audience } from "./blast-people";
import { emailProblem, sendEmail } from "./email";
import { blast, formSender } from "./email-templates";
import type { StoredAnswer } from "./form";
import { listReferrals, ownerPlan } from "./forms";
import { allow, giveBack, take, taken } from "./http";
import { plainText } from "./links";

const { blasts, blastPeople, blastReaders, submissions, users } = schema;
const DAY = 86_400;
/** What an owner's plan lets them send is counted over this long, from their first blast. */
const MONTH = 30 * DAY;

/** Resend takes this many letters at once. */
const BATCH = 100;
/**
 * One request sends this many batches, or for this long, and then says how far it is. The page asks again until everyone has it:
 * nothing runs on a timer here, and Cloudflare stops work that goes on after an answer.
 */
const BATCHES = 5;
const STEP_MS = 12_000;
/** Resend takes a few requests a second, and other emails need some of them. */
const PAUSE_MS = 400;

const LIMIT_TODAY = "One Forms has sent as many blast emails as it can today. The rest are waiting: come back tomorrow and press Continue.";
const LIMIT_SERVICE = "The email service has reached its limit. The rest are waiting: come back later and press Continue.";
const NOT_SENT = "The email service isn't answering. The rest are waiting: press Continue in a few minutes.";

type Form = typeof schema.forms.$inferSelect;
type Sender = { id: string; name: string; email: string };

const hashOf = (email: string) => createHash("sha256").update(email).digest("hex");
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** How many more blast emails the owner of a form can send, and until when that counts. */
export async function blastAllowance(ownerId: string) {
  const [plan, used] = await Promise.all([ownerPlan(ownerId), taken("blast", ownerId)]);
  return { most: plan.blast, left: Math.max(0, plan.blast - used.count), until: used.resetAt?.toISOString() ?? null };
}
export type Allowance = Awaited<ReturnType<typeof blastAllowance>>;

/** The people a blast would reach, without those who asked this owner for no more messages. A problem when the group isn't there any more. */
export async function reach(form: Form, audience: Audience): Promise<{ problem: string } | { emails: string[]; stopped: number; name: string }> {
  const field = audience.question ? form.doc.fields.find((f) => f.id === audience.question) : undefined;
  const referral = audience.referral ? (await listReferrals(form.id)).find((r) => r.id === audience.referral) : undefined;
  if ((audience.question && (!field || !choicesOf(field).includes(audience.answer))) || (audience.referral && !referral)) {
    return { problem: "This group isn't there any more. Reload the page and choose again." };
  }
  const db = await getDb();
  // Only the answers that say who it is and which group they are in, so a form with many thousands of long responses fits in memory.
  const answers = sql<StoredAnswer[]>`(
    select coalesce(jsonb_agg(a.item order by a.place), '[]'::jsonb) from jsonb_array_elements(${submissions.answers}) with ordinality as a(item, place)
    where a.item->>'type' = 'email' or (a.item->>'type' = 'short_text' and a.item->>'label' ~* 'mail') or a.item->>'id' = ${audience.question})`;
  const [rows, stops] = await Promise.all([
    db.select({ answers }).from(submissions).where(and(eq(submissions.formId, form.id), referral && eq(submissions.referralId, referral.id))),
    db.select({ hash: blastReaders.hash }).from(blastReaders).where(and(eq(blastReaders.ownerId, form.ownerId), isNotNull(blastReaders.stoppedAt))),
  ]);
  const all = addressesOf(rows, field && { field, choice: audience.answer });
  const stopped = new Set(stops.map(({ hash }) => hash));
  const emails = stopped.size ? all.filter((email) => !stopped.has(hashOf(email))) : all;
  const name = audienceName({ question: field && plainText(field.label), choice: audience.answer, referral: referral?.name });
  return { emails, stopped: all.length - emails.length, name };
}

const counted = (state: "waiting" | "sent" | "skipped") => sql<number>`(count(*) filter (where ${blastPeople.state} = ${state}))::int`;
const summary = {
  id: blasts.id,
  subject: blasts.subject,
  audience: blasts.audience,
  at: blasts.createdAt,
  sent: counted("sent"),
  waiting: counted("waiting"),
  skipped: counted("skipped"),
};

/** The blasts of a form, newest first, and how far each one is. */
export async function listBlasts(formId: string, id?: string) {
  const rows = await (await getDb())
    .select(summary)
    .from(blasts)
    .leftJoin(blastPeople, eq(blastPeople.blastId, blasts.id))
    .where(and(eq(blasts.formId, formId), id ? eq(blasts.id, id) : undefined))
    .groupBy(blasts.id)
    .orderBy(desc(blasts.createdAt))
    .limit(100);
  return rows.map((row) => ({ ...row, at: row.at.toISOString() }));
}
export type Blast = Awaited<ReturnType<typeof listBlasts>>[number];

type Words = { subject: string; message: string };

/**
 * Stores a blast with everyone it goes to. Nobody is emailed yet: that is sendSome.
 * "id" comes from the page, so that pressing Send again after a lost answer finds the same blast instead of making another.
 * "people" is what the button said. When someone answered or stopped messages in the meantime, it asks again.
 */
export async function createBlast(form: Form, by: Sender, { id, people, audience, ...words }: Words & { id: string; people: number; audience: Audience }): Promise<{ problem: string; people?: number; stopped?: number } | { blast: Blast }> {
  const [made] = await listBlasts(form.id, id);
  if (made) return { blast: made };
  const found = await reach(form, audience);
  if ("problem" in found) return found;
  const { emails, stopped, name } = found;
  if (!emails.length) return { problem: "Nobody in this group can be emailed.", people: 0, stopped };
  if (emails.length !== people) return { problem: "The number of people in this group just changed. Check it, then send.", people: emails.length, stopped };
  const { most, left } = await blastAllowance(form.ownerId);
  if (emails.length > left || !(await take("blast", form.ownerId, emails.length, most, MONTH))) {
    return { problem: `This form's plan has ${left.toLocaleString("en")} of its ${most.toLocaleString("en")} blast emails left this month. Choose a smaller group.` };
  }
  try {
    // One statement, so there is never a blast with only some of its people. The addresses go as one value, because a query takes only so many.
    await (await getDb()).execute(sql`
      with made as (
        insert into blasts (id, form_id, by_user_id, subject, message, audience)
        values (${id}::uuid, ${form.id}::uuid, ${by.id}::uuid, ${words.subject}, ${words.message}, ${name}) returning id
      )
      insert into blast_people (blast_id, email) select made.id, e.email from made, jsonb_array_elements_text(${JSON.stringify(emails)}::jsonb) as e(email)`);
  } catch (error) {
    await giveBack("blast", form.ownerId, emails.length);
    // The same button pressed twice at once: the other one made it.
    const [other] = await listBlasts(form.id, id);
    if (other) return { blast: other };
    throw error;
  }
  return { blast: (await listBlasts(form.id, id))[0] };
}

/** Takes the next people for this request alone. They count as sent from here on, so nobody else emails them too. */
async function claim(blastId: string, most: number): Promise<string[]> {
  const rows = await (await getDb())
    .update(blastPeople)
    .set({ state: "sent" })
    .where(and(eq(blastPeople.blastId, blastId), sql`${blastPeople.email} = any (array(select p.email from blast_people p where p.blast_id = ${blastId}::uuid and p.state = 'waiting' order by p.email limit ${most}::int for update skip locked))`))
    .returning({ email: blastPeople.email });
  return rows.map(({ email }) => email).sort();
}

const mark = async (blastId: string, emails: string[], state: "waiting" | "skipped") => {
  if (emails.length) await (await getDb()).update(blastPeople).set({ state }).where(and(eq(blastPeople.blastId, blastId), sql`${blastPeople.email} = any (array(select jsonb_array_elements_text(${JSON.stringify(emails)}::jsonb)))`));
};

type Letter = { to: string; email: ReturnType<typeof blast> };
type Sent = { unsent: string[]; refused: string[]; problem?: string };

/**
 * Sends one batch. An address that the email service refuses would hold back everyone with it, so such a batch is halved until it is alone.
 * The same letters always carry the same name, so when an answer got lost and they are sent again, Resend doesn't.
 */
async function sendBatch(blastId: string, letters: Letter[], options: { replyTo: string; sender: string }): Promise<Sent> {
  const id = `blast-${createHash("sha256").update(`${blastId} ${letters.map(({ to }) => to).join(" ")}`).digest("hex")}`;
  const problem = await emailProblem(letters, { ...options, id });
  // Already sent under this name, with something else about the form different then.
  if (!problem || problem.includes("invalid_idempotent_request")) return { unsent: [], refused: [] };
  const all = letters.map(({ to }) => to);
  if (!/^4(?:00|22)\b/.test(problem)) return { unsent: all, refused: [], problem: /quota/i.test(problem) ? LIMIT_SERVICE : NOT_SENT };
  if (all.length === 1) return { unsent: [], refused: all };
  const half = Math.ceil(letters.length / 2);
  await pause(PAUSE_MS);
  const first = await sendBatch(blastId, letters.slice(0, half), options);
  if (first.problem) return { ...first, unsent: [...first.unsent, ...all.slice(half)] };
  await pause(PAUSE_MS);
  const second = await sendBatch(blastId, letters.slice(half), options);
  return { ...second, refused: [...first.refused, ...second.refused] };
}

/** Emails the next people of a blast who don't have it yet. Says how far it is, and what stopped it if something did. */
export async function sendSome(form: Form, blastId: string, asking: Sender, origin: string): Promise<{ blast: Blast; problem?: string } | null> {
  const db = await getDb();
  const [row] = await db
    .select({ subject: blasts.subject, message: blasts.message, name: users.name, email: users.email })
    .from(blasts)
    .leftJoin(users, eq(users.id, blasts.byUserId))
    .where(and(eq(blasts.id, blastId), eq(blasts.formId, form.id)));
  if (!row) return null;
  const plan = await ownerPlan(form.ownerId);
  // It stays from whoever wrote it, also when somebody else presses Continue.
  const by = row.email ? { name: row.name!, email: row.email } : asking;
  const words = { form: form.doc.title, subject: row.subject, message: row.message, by: by.name, from: by.email, design: form.doc.design, branded: !plan.unbranded, origin };
  const options = { replyTo: by.email, sender: formSender(form.doc, plan) };

  const start = Date.now();
  let problem: string | undefined;
  for (let i = 0; i < BATCHES && !problem && Date.now() - start < STEP_MS; i++) {
    if (i) await pause(PAUSE_MS);
    const most = mostADay();
    const today = Math.max(0, most - (await taken("blast-day", "all")).count);
    const claimed = today ? await claim(blastId, Math.min(BATCH, today)) : [];
    if (!claimed.length) {
      if (!today) problem = LIMIT_TODAY;
      break;
    }
    if (!(await take("blast-day", "all", claimed.length, most, DAY))) {
      await mark(blastId, claimed, "waiting");
      problem = LIMIT_TODAY;
      break;
    }
    let left = claimed;
    let skipped: string[] = [];
    try {
      // Setting the hash to itself makes Postgres return the people it knows already as well.
      const readers = await db.insert(blastReaders).values(claimed.map((email) => ({ ownerId: form.ownerId, hash: hashOf(email) }))).onConflictDoUpdate({ target: [blastReaders.ownerId, blastReaders.hash], set: { hash: sql`excluded.hash` } }).returning();
      const known = new Map(readers.map((reader) => [reader.hash, reader]));
      // They asked for no more messages after this blast was made.
      const stopped = claimed.filter((email) => known.get(hashOf(email))!.stoppedAt);
      const letters = claimed.filter((email) => !stopped.includes(email)).map((email) => ({ to: email, email: blast({ ...words, token: known.get(hashOf(email))!.token }) }));
      const result: Sent = letters.length ? await sendBatch(blastId, letters, options) : { unsent: [], refused: [] };
      problem = result.problem;
      left = result.unsent;
      skipped = [...stopped, ...result.refused];
    } finally {
      await Promise.all([
        mark(blastId, left, "waiting"),
        mark(blastId, skipped, "skipped"),
        left.length + skipped.length && giveBack("blast-day", "all", left.length + skipped.length),
        skipped.length && giveBack("blast", form.ownerId, skipped.length),
      ]);
    }
  }
  const [now] = await listBlasts(form.id, blastId);
  return { blast: now, ...(now.waiting > 0 && problem && { problem }) };
}

/** The blast as it would arrive, to the person writing it and nobody else. Says what went wrong, or "". */
export async function testBlast(form: Form, by: Sender, words: Words, origin: string): Promise<string> {
  if (!(await allow("test-email", by.id, 10, 3600))) return "That was the tenth test this hour. Try again later.";
  const plan = await ownerPlan(form.ownerId);
  // The link that stops messages belongs to nobody, so trying it out changes nothing.
  const letter = blast({ form: form.doc.title, ...words, by: by.name, from: by.email, design: form.doc.design, branded: !plan.unbranded, origin, token: "00000000-0000-4000-8000-000000000000" });
  const sent = await sendEmail(by.email, { ...letter, subject: `Test: ${letter.subject}` }, { replyTo: by.email, sender: formSender(form.doc, plan), once: true });
  return sent ? "" : "The email couldn't be sent. Try again in a few minutes.";
}

/** Someone who got a blast doesn't want more from the owner of that form. The link in it holds the token. */
export async function stopMessages(token: string) {
  await (await getDb()).update(blastReaders).set({ stoppedAt: sql`now()` }).where(and(eq(blastReaders.token, token), isNull(blastReaders.stoppedAt)));
}
