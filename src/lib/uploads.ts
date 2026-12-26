import "server-only";
import { and, eq, gt, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { UPLOAD_DAYS, UPLOAD_SHARES, UPLOAD_STORE_MB, UPLOAD_UNSENT_MINUTES, type StoredAnswer } from "./form";

const DAY = 86_400_000;
/** A picture nobody sent a response with is deleted after this long: time enough to finish the form. */
const UNSENT_MS = UPLOAD_UNSENT_MINUTES * 60_000;

/** The most all pictures together may take, so they can't fill the database that holds everything else. */
const mostStored = () => (Number(process.env.UPLOADS_MAX_MB) || UPLOAD_STORE_MB) * 1_000_000;

const t = schema.uploads;

/**
 * Deletes pictures that are past their date. Nothing runs on a timer, so this is called when someone
 * uploads a picture or sends a response with one. A picture past its date is never shown, deleted yet or not.
 */
export const clearUploads = async () => (await getDb()).delete(t).where(lt(t.expiresAt, sql`now()`));

/** Stores a picture someone is about to send with their response. Returns its id, or nothing when there is no room for it. */
export async function addUpload({ id: formId, ownerId }: { id: string; ownerId: string }, fieldId: string, jpeg: Buffer): Promise<string | null> {
  const db = await getDb();
  await clearUploads();
  const { forms } = schema;
  const theirs = sql`${forms.ownerId} = ${ownerId}`;
  const sum = (only?: ReturnType<typeof sql>) => (only ? sql<number>`coalesce(sum(${t.bytes}) filter (where ${only}), 0)` : sql<number>`coalesce(sum(${t.bytes}), 0)`).mapWith(Number);
  const [stored] = await db
    .select({ all: sum(), owner: sum(theirs), unsent: sum(sql`${theirs} and ${t.submissionId} is null`), unsentForm: sum(sql`${t.formId} = ${formId} and ${t.submissionId} is null`) })
    .from(t)
    .innerJoin(forms, eq(forms.id, t.formId));
  const most = mostStored();
  // Two pictures that arrive together can both fit by this count. The next one is counted against both, so the space is passed by a few pictures at most.
  const over = (held: number, share = 1) => held + jpeg.length > most * share;
  const full = over(stored.all) ? "all" : over(stored.owner, UPLOAD_SHARES.owner) ? "owner" : over(stored.unsent, UPLOAD_SHARES.unsent) ? "unsent" : over(stored.unsentForm, UPLOAD_SHARES.unsentForm) ? "unsent on this form" : null;
  if (full) {
    const mb = (bytes: number) => Math.round(bytes / 1_000_000);
    console.error(`No room for a picture (${full}): ${mb(stored.all)} MB in all, ${mb(stored.owner)} MB for the owner of form ${formId}, ${mb(stored.unsent)} MB of that not sent. UPLOADS_MAX_MB is the limit for all.`);
    return null;
  }
  const [{ id }] = await db
    .insert(t)
    .values({ formId, fieldId, jpeg: jpeg.toString("base64"), bytes: jpeg.length, expiresAt: new Date(Date.now() + UNSENT_MS) })
    .returning({ id: t.id });
  return id;
}

const pictures = (answers: StoredAnswer[]) => answers.filter((a) => a.type === "upload" && typeof a.value === "string" && a.value);

/** The upload answers that don't name a picture waiting for this form and question. */
export async function missingUploads(formId: string, answers: StoredAnswer[]): Promise<string[]> {
  const asked = pictures(answers);
  if (!asked.length) return [];
  const db = await getDb();
  const found = await db
    .select({ id: t.id, fieldId: t.fieldId })
    .from(t)
    .where(and(eq(t.formId, formId), isNull(t.submissionId), gt(t.expiresAt, sql`now()`), inArray(t.id, asked.map((a) => a.value as string))));
  return asked.filter((a) => !found.some((f) => f.id === a.value && f.fieldId === a.id)).map((a) => a.id);
}

/** Ties the pictures to the response they were sent with, and starts the days they are kept for. */
export async function keepUploads(formId: string, submissionId: string, answers: StoredAnswer[], now = new Date()) {
  const asked = pictures(answers);
  if (!asked.length) return;
  const db = await getDb();
  await db
    .update(t)
    .set({ submissionId, expiresAt: new Date(now.getTime() + UPLOAD_DAYS * DAY) })
    .where(and(eq(t.formId, formId), isNull(t.submissionId), inArray(t.id, asked.map((a) => a.value as string))));
}

/** A picture sent with a response to this form, for the people who can read its responses. */
export async function readUpload(formId: string, id: string): Promise<Buffer | null> {
  const db = await getDb();
  const [row] = await db
    .select({ jpeg: t.jpeg })
    .from(t)
    .where(and(eq(t.id, id), eq(t.formId, formId), isNotNull(t.submissionId), gt(t.expiresAt, sql`now()`)));
  return row ? Buffer.from(row.jpeg, "base64") : null;
}
