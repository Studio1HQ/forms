import { isImageId } from "./design";
import { isQuestion, UPLOAD_DAYS, uploadsEnd, type FormDoc, type StoredAnswer } from "./form";
import { plainText } from "./links";

/** Current questions first, then any since-removed ones that still have answers. */
export function answerColumns(doc: FormDoc, rows: { answers: StoredAnswer[] }[]) {
  const columns = new Map<string, string>();
  for (const field of doc.fields) if (isQuestion(field.type)) columns.set(field.id, plainText(field.label));
  for (const row of rows) for (const a of row.answers) if (!columns.has(a.id)) columns.set(a.id, a.label);
  return [...columns].map(([id, label]) => ({ id, label }));
}

/** A picture has a day it is deleted. A file that is kept as it was sent has a name instead, and stays. */
type Sent = { id: string; ends: Date; gone: boolean; file?: undefined } | { id: string; file: string; gone: false; ends?: undefined };

/** The picture sent as this answer, when it is deleted, and whether that has happened by now. Or the file. Nothing when the answer is neither. */
export function pictureOf(answer: StoredAnswer | undefined, sentAt: Date, now = new Date()): Sent | null {
  if (answer?.type !== "upload" || typeof answer.value !== "string" || !isImageId(answer.value)) return null;
  if (answer.file) return { id: answer.value, file: answer.file, gone: false };
  const ends = uploadsEnd(sentAt);
  return { id: answer.value, ends, gone: ends <= now };
}

/** What stands in for a picture once it has been deleted. */
export const PICTURE_GONE = `Picture deleted after ${UPLOAD_DAYS} days`;

/** Who sent a response, from the answers that say so. Each part is "" when the form didn't ask. */
export function personOf(answers: StoredAnswer[]): { name: string; email: string } {
  const find = (test: (a: StoredAnswer) => boolean) => {
    const value = answers.find((a) => typeof a.value === "string" && a.value.trim() && test(a))?.value;
    return typeof value === "string" ? value.trim() : "";
  };
  const labelled = (pattern: RegExp) => find((a) => a.type === "short_text" && pattern.test(a.label.trim().replace(/[\s*:?]+$/, "")));
  const parts = [labelled(/^first name$/i), labelled(/^(last name|surname|family name)$/i)].filter(Boolean).join(" ");
  return {
    name: parts || labelled(/^name$|\b(full|your|participant|attendee|applicant|candidate|guest|contact|lead(er)?)(['’]s)? (full )?name\b/i) || find((a) => a.type === "github_star"),
    email: find((a) => a.type === "email") || labelled(/\be-?mail\b/i),
  };
}
