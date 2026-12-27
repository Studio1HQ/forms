import "server-only";
import { and, eq, gt, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { FILE_SHARES, UPLOAD_DAYS, UPLOAD_SHARES, UPLOAD_STORE_MB, UPLOAD_UNSENT_MINUTES, type StoredAnswer } from "./form";

const DAY = 86_400_000;
/** A picture or file nobody sent a response with is deleted after this long: time enough to finish the form. */
const UNSENT_MS = UPLOAD_UNSENT_MINUTES * 60_000;

/** The most all pictures and files together may take, so they can't fill the database that holds everything else. */
const mostStored = () => (Number(process.env.UPLOADS_MAX_MB) || UPLOAD_STORE_MB) * 1_000_000;

const t = schema.uploads;

/**
 * Deletes pictures that are past their date. Nothing runs on a timer, so this is called when someone
 * uploads a picture or sends a response with one. A picture past its date is never shown, deleted yet or not.
 * Files that are kept with their response have no date, so this never finds them.
 */
export const clearUploads = async () => (await getDb()).delete(t).where(lt(t.expiresAt, sql`now()`));

/** Stores a picture, or a file with a name and a kind, that someone is about to send with their response. Returns its id, or nothing when there is no room for it. */
export async function addUpload({ id: formId, ownerId }: { id: string; ownerId: string }, fieldId: string, bytes: Buffer, file?: { name: string; mime: string }): Promise<string | null> {
  const db = await getDb();
  await clearUploads();
  const { forms } = schema;
  const theirs = sql`${forms.ownerId} = ${ownerId}`;
  const files = sql`${t.name} is not null`;
  // Unsent files count towards the limit for files, and unsent pictures towards theirs.
  const unsent = sql`${t.submissionId} is null and ${file ? files : sql`${t.name} is null`}`;
  const sum = (only?: ReturnType<typeof sql>) => (only ? sql<number>`coalesce(sum(${t.bytes}) filter (where ${only}), 0)` : sql<number>`coalesce(sum(${t.bytes}), 0)`).mapWith(Number);
  const [stored] = await db
    .select({
      all: sum(),
      owner: sum(theirs),
      unsent: sum(sql`${theirs} and ${unsent}`),
      unsentForm: sum(sql`${t.formId} = ${formId} and ${unsent}`),
      files: sum(files),
      ownerFiles: sum(sql`${theirs} and ${files}`),
    })
    .from(t)
    .innerJoin(forms, eq(forms.id, t.formId));
  const most = mostStored();
  // Two pictures that arrive together can both fit by this count. The next one is counted against both, so the space is passed by a few pictures at most.
  const over = (held: number, share = 1) => held + bytes.length > most * share;
  const full = over(stored.all)
    ? "all"
    : over(stored.owner, UPLOAD_SHARES.owner)
      ? "owner"
      : over(stored.unsent, UPLOAD_SHARES.unsent)
        ? "unsent"
        : over(stored.unsentForm, UPLOAD_SHARES.unsentForm)
          ? "unsent on this form"
          : file && over(stored.files, FILE_SHARES.all)
            ? "files"
            : file && over(stored.ownerFiles, FILE_SHARES.owner)
              ? "files of the owner"
              : null;
  if (full) {
    const mb = (bytes: number) => Math.round(bytes / 1_000_000);
    console.error(
      `No room for a ${file ? "file" : "picture"} (${full}): ${mb(stored.all)} MB in all, ${mb(stored.files)} MB of that files. ${mb(stored.owner)} MB for the owner of form ${formId}, ${mb(stored.ownerFiles)} MB of that files. UPLOADS_MAX_MB is the limit for all.`,
    );
    return null;
  }
  const [{ id }] = await db
    .insert(t)
    .values({ formId, fieldId, jpeg: bytes.toString("base64"), bytes: bytes.length, name: file?.name, mime: file?.mime, expiresAt: new Date(Date.now() + UNSENT_MS) })
    .returning({ id: t.id });
  return id;
}

const pictures = (answers: StoredAnswer[]) => answers.filter((a) => a.type === "upload" && typeof a.value === "string" && a.value);

/** The upload answers that don't name a picture or file waiting for this form and question. Those that name a file to keep get its name. */
export async function missingUploads(formId: string, answers: StoredAnswer[]): Promise<string[]> {
  const asked = pictures(answers);
  if (!asked.length) return [];
  const db = await getDb();
  const found = await db
    .select({ id: t.id, fieldId: t.fieldId, name: t.name })
    .from(t)
    .where(and(eq(t.formId, formId), isNull(t.submissionId), gt(t.expiresAt, sql`now()`), inArray(t.id, asked.map((a) => a.value as string))));
  return asked
    .filter((answer) => {
      const upload = found.find((f) => f.id === answer.value && f.fieldId === answer.id);
      if (upload?.name) answer.file = upload.name;
      return !upload;
    })
    .map((answer) => answer.id);
}

/** Ties the pictures and files to the response they were sent with. Starts the days a picture is kept for. A file stays, so it has no date any more. */
export async function keepUploads(formId: string, submissionId: string, answers: StoredAnswer[], now = new Date()) {
  const asked = pictures(answers);
  if (!asked.length) return;
  const db = await getDb();
  await db
    .update(t)
    .set({ submissionId, expiresAt: sql`case when ${t.name} is null then ${new Date(now.getTime() + UPLOAD_DAYS * DAY).toISOString()}::timestamptz end` })
    .where(and(eq(t.formId, formId), isNull(t.submissionId), inArray(t.id, asked.map((a) => a.value as string))));
}

/** A picture or file sent with a response to this form, for the people who can read its responses. Only a file has a name. */
export async function readUpload(formId: string, id: string): Promise<{ bytes: Buffer; name: string | null; mime: string } | null> {
  const db = await getDb();
  const [row] = await db
    .select({ jpeg: t.jpeg, name: t.name, mime: t.mime })
    .from(t)
    .where(and(eq(t.id, id), eq(t.formId, formId), isNotNull(t.submissionId), or(isNull(t.expiresAt), gt(t.expiresAt, sql`now()`))));
  return row ? { bytes: Buffer.from(row.jpeg, "base64"), name: row.name, mime: row.mime ?? "image/jpeg" } : null;
}
