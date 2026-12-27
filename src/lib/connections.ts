import "server-only";
import { and, asc, count, eq, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { StoredAnswer } from "./form";
import { allow } from "./http";
import { answerColumns } from "./responses";
import { SheetsError, sheetsClient, spreadsheetId, spreadsheetLink, type SheetsAccount } from "./sheets";
import { MOST_SLACK, postToSlack, slackAddress, slackHello, slackHint, slackMessage } from "./slack";

const { connections: t, sheetQueue, submissions, forms, referrals } = schema;
type Form = typeof forms.$inferSelect;
type Connection = typeof t.$inferSelect;
type Kind = Connection["kind"];
export type Result = { problem: string } | { ok: true };

const mine = (formId: string, kind: Kind) => and(eq(t.formId, formId), eq(t.kind, kind));

/** Google Sheets is offered only when One Forms has an account there. */
export function sheetsAccount(): SheetsAccount | null {
  const email = process.env.GOOGLE_SHEETS_EMAIL?.trim();
  const key = process.env.GOOGLE_SHEETS_KEY?.trim();
  return email && key ? { email, key } : null;
}

/** Where a form's responses go, for the people who can change it. The address of a Slack channel stays here: whoever has it can post there. */
export async function listConnections(formId: string) {
  const db = await getDb();
  const [rows, [{ waiting }]] = await Promise.all([
    db.select().from(t).where(eq(t.formId, formId)),
    db.select({ waiting: count() }).from(sheetQueue).where(eq(sheetQueue.formId, formId)),
  ]);
  const find = (kind: Kind) => {
    const row = rows.find((r) => r.kind === kind);
    return row && { ...row, shown: { label: row.label, problem: row.problem, lastAt: row.lastAt?.toISOString() ?? null } };
  };
  const [slack, sheets] = [find("slack"), find("sheets")];
  return {
    slack: slack?.shown ?? null,
    sheets: sheets ? { ...sheets.shown, link: spreadsheetLink(sheets.target, sheets.tab), waiting } : null,
    /** Who to share a spreadsheet with. Null when Google Sheets isn't set up on this site. */
    sheetsEmail: sheetsAccount()?.email ?? null,
  };
}
export type Connections = Awaited<ReturnType<typeof listConnections>>;

async function connect(formId: string, kind: Kind, userId: string, to: Pick<Connection, "target" | "label"> & Partial<Connection>) {
  const row = { tab: null, columns: [], lastAt: null, ...to, problem: "", lockedUntil: null, byUserId: userId, createdAt: new Date() };
  await (await getDb()).insert(t).values({ formId, kind, ...row }).onConflictDoUpdate({ target: [t.formId, t.kind], set: row });
}

export async function disconnect(formId: string, kind: Kind) {
  const db = await getDb();
  await db.delete(t).where(mine(formId, kind));
  if (kind === "sheets") await db.delete(sheetQueue).where(eq(sheetQueue.formId, formId));
}

// Slack

const responsesPage = (origin: string, formId: string) => `${origin}/forms/${formId}/responses`;

/** Says hello in the channel first, so a link that doesn't work is never kept. */
export async function connectSlack(form: Form, userId: string, link: string, origin: string): Promise<Result> {
  const read = slackAddress(link);
  if ("problem" in read) return read;
  const problem = await postToSlack(read.address, slackHello(form.doc.title, responsesPage(origin, form.id)), { waits: [] });
  if (problem) return { problem };
  await connect(form.id, "slack", userId, { target: read.address, label: slackHint(read.address), lastAt: new Date() });
  return { ok: true };
}

/** Keeps what came of a message, unless the channel was changed meanwhile. */
async function noteSlack({ formId, target }: Connection, problem = "") {
  await (await getDb()).update(t).set({ problem, ...(!problem && { lastAt: new Date() }) }).where(and(mine(formId, "slack"), eq(t.target, target)));
}

export async function testSlack(form: Form, origin: string) {
  const [link] = await (await getDb()).select().from(t).where(mine(form.id, "slack"));
  if (link) await noteSlack(link, await postToSlack(link.target, slackHello(form.doc.title, responsesPage(origin, form.id), true), { waits: [] }));
}

async function postResponse(form: Form, link: Connection, response: { id: string; answers: StoredAnswer[] }, origin: string) {
  if (!(await allow("slack", form.id, MOST_SLACK, 3600))) return;
  const url = `${responsesPage(origin, form.id)}?view=individual&r=${response.id}`;
  await noteSlack(link, await postToSlack(link.target, slackMessage({ form: form.doc.title, answers: response.answers, url })));
}

// Google Sheets

/** Longer than one round of adding rows can take. A server that stops halfway keeps others out only until then. */
const LOCK_MS = 60_000;
/** Google asks for at most 2 MB at a time. */
const MOST_ROWS = 500;
const MOST_BYTES = 1_000_000;
/** New rounds start this long. The last one can take 17 seconds more, and Cloudflare stops everything 30 seconds after someone has their answer. */
const SYNC_MS = 12_000;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Whoever knows a spreadsheet's link could have One Forms write to it. So once it is connected, only its people can connect it again. */
async function isTaken(target: string, form: Form) {
  const others = await (await getDb())
    .select({ ownerId: forms.ownerId, orgId: forms.orgId })
    .from(t)
    .innerJoin(forms, eq(forms.id, t.formId))
    .where(and(eq(t.kind, "sheets"), eq(t.target, target), ne(t.formId, form.id)));
  return others.some((other) => other.ownerId !== form.ownerId && !(other.orgId && other.orgId === form.orgId));
}

/** Makes a tab for the form in a spreadsheet that was shared with One Forms, and puts every response so far in the queue for it. */
export async function connectSheet(form: Form, userId: string, link: string): Promise<Result> {
  const account = sheetsAccount();
  if (!account) return { problem: "Google Sheets isn't set up on this site." };
  const target = spreadsheetId(link);
  if (!target) return { problem: "Paste the link of a Google spreadsheet. It starts with https://docs.google.com/spreadsheets/d/" };
  if (await isTaken(target, form)) return { problem: "This spreadsheet is connected to someone else's form. Use another one." };
  const db = await getDb();
  const [before] = await db.select({ lockedUntil: t.lockedUntil }).from(t).where(mine(form.id, "sheets"));
  if (before?.lockedUntil && before.lockedUntil > new Date()) return { problem: "Responses are being added right now. Try again in a minute." };

  const columns = answerColumns(form.doc, []);
  try {
    const { name, tab } = await sheetsClient(account).start(target, form.doc.title, columns);
    await connect(form.id, "sheets", userId, { target, label: name, tab, columns: columns.map((column) => column.id) });
  } catch (error) {
    if (error instanceof SheetsError) return { problem: error.message };
    throw error;
  }
  // After the form is connected: a response that arrives from now on puts itself in the queue.
  await db.insert(sheetQueue).select(db.select({ submissionId: submissions.id, formId: submissions.formId }).from(submissions).where(eq(submissions.formId, form.id))).onConflictDoNothing();
  return { ok: true };
}

/**
 * Puts a response in the queue for its form's spreadsheet, if there is one, before the person has their answer. So it gets
 * there even when Google isn't answering now. The response is saved already, so a problem here must not look like it wasn't.
 */
export async function queueForSheet(formId: string, submissionId: string) {
  try {
    await (await getDb()).execute(
      sql`insert into sheet_queue (submission_id, form_id) select ${submissionId}::uuid, ${formId}::uuid where exists (select 1 from connections where form_id = ${formId}::uuid and kind = 'sheets') on conflict do nothing`,
    );
  } catch (error) {
    console.error(`Response ${submissionId} isn't in the queue for its spreadsheet:`, error);
  }
}

const isWaiting = async (formId: string) => (await (await getDb()).select({ id: sheetQueue.submissionId }).from(sheetQueue).where(eq(sheetQueue.formId, formId)).limit(1)).length > 0;

/** The oldest responses in the queue, as many as go to Google at once. */
async function nextRows(formId: string) {
  const rows = await (await getDb())
    .select({ id: submissions.id, answers: submissions.answers, at: submissions.createdAt, community: referrals.name })
    .from(sheetQueue)
    .innerJoin(submissions, eq(submissions.id, sheetQueue.submissionId))
    .leftJoin(referrals, eq(referrals.id, submissions.referralId))
    .where(eq(sheetQueue.formId, formId))
    .orderBy(asc(submissions.createdAt), asc(submissions.id))
    .limit(MOST_ROWS);
  let bytes = 0;
  const fits = rows.findIndex((row) => (bytes += JSON.stringify(row.answers).length) > MOST_BYTES);
  return fits < 0 ? rows : rows.slice(0, Math.max(1, fits));
}

/**
 * Adds the responses in the queue to the form's spreadsheet. One at a time does this, so nothing is added twice. The others
 * wait for their turn, and leave as soon as the queue is empty. What is still there in the end goes with the next response.
 * A response stays in the queue until Google has it. If Google's answer got lost on the way, it is there twice, which is better than not at all.
 */
export async function addToSheet(form: Form, origin: string) {
  const account = sheetsAccount();
  if (!account) return;
  const db = await getDb();
  const until = Date.now() + SYNC_MS;
  const google = sheetsClient(account, { until });
  const uploads = `${origin}/api/forms/${form.id}/uploads/`;
  const lockTime = () => new Date(Date.now() + LOCK_MS);

  while (Date.now() < until && (await isWaiting(form.id))) {
    let lock = lockTime();
    const [link] = await db.update(t).set({ lockedUntil: lock }).where(and(mine(form.id, "sheets"), or(isNull(t.lockedUntil), lt(t.lockedUntil, new Date())))).returning();
    if (!link) {
      await pause(1500);
      continue;
    }
    const { target, tab } = link;
    if (tab === null) return;
    // Nothing below touches a spreadsheet that was connected instead of this one meanwhile.
    const held = () => and(mine(form.id, "sheets"), eq(t.target, target), eq(t.lockedUntil, lock));
    let { columns } = link;
    let problem = "";
    try {
      for (let rows = await nextRows(form.id); rows.length && Date.now() < until; rows = await nextRows(form.id)) {
        const fresh = answerColumns(form.doc, rows).filter((column) => !columns.includes(column.id));
        await google.add({ id: target, tab, columns, fresh, rows, uploads });
        columns = [...columns, ...fresh.map((column) => column.id)];
        const next = lockTime();
        const kept = await db.update(t).set({ columns, lockedUntil: next, problem: "", lastAt: new Date() }).where(held()).returning({ id: t.formId });
        if (!kept.length) return;
        lock = next;
        await db.delete(sheetQueue).where(inArray(sheetQueue.submissionId, rows.map((row) => row.id)));
      }
    } catch (error) {
      if (!(error instanceof SheetsError)) console.error(`Adding responses of form ${form.id} to its spreadsheet failed:`, error);
      problem = error instanceof SheetsError ? error.message : "The responses couldn't be added. Try again.";
    }
    await db.update(t).set({ lockedUntil: null, ...(problem && { problem }) }).where(held());
    if (problem) return;
  }
}

/** Sends a new response on to where the form's people want it. Runs after the person has their answer. */
export async function passOn(form: Form, response: { id: string; answers: StoredAnswer[] }, origin: string) {
  const links = await (await getDb()).select().from(t).where(eq(t.formId, form.id));
  const slack = links.find((link) => link.kind === "slack");
  const results = await Promise.allSettled([slack && postResponse(form, slack, response, origin), links.some((link) => link.kind === "sheets") && addToSheet(form, origin)]);
  for (const result of results) if (result.status === "rejected") console.error("Passing on a response failed:", result.reason);
}
