import "server-only";
import { and, eq, gt, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { UPLOAD_DAYS, type StoredAnswer } from "./form";

const DAY = 86_400_000;
/** A picture nobody sent a response with is deleted after this long. */
const UNSENT_MS = DAY;

/**
 * The most all pictures together may take, so they can't fill the database that holds everything else.
 * 200 MB is about a thousand pictures. UPLOADS_MAX_MB changes it.
 */
const mostStored = () => (Number(process.env.UPLOADS_MAX_MB) || 200) * 1_000_000;

const t = schema.uploads;

/**
 * Deletes pictures that are past their date. Nothing runs on a timer, so this is called when someone
 * uploads a picture or sends a response with one. A picture past its date is never shown, deleted yet or not.
 */
export const clearUploads = async () => (await getDb()).delete(t).where(lt(t.expiresAt, sql`now()`));

/** Stores a picture someone is about to send with their response. Returns its id, or nothing when the storage is full. */
export async function addUpload(formId: string, fieldId: string, jpeg: Buffer): Promise<string | null> {
  const db = await getDb();
  await clearUploads();
  const [{ stored }] = await db.select({ stored: sql<number>`coalesce(sum(${t.bytes}), 0)`.mapWith(Number) }).from(t);
  if (stored + jpeg.length > mostStored()) {
    console.error(`Uploads are full: ${Math.round(stored / 1_000_000)} MB stored. Raise UPLOADS_MAX_MB or wait for pictures to be deleted.`);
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
