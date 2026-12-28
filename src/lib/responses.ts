import { isImageId } from "./design";
import { displayAnswer, hasOptions, isQuestion, UPLOAD_DAYS, uploadsEnd, type FieldType, type FormDoc, type StoredAnswer } from "./form";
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

type Test = (answer: StoredAnswer) => boolean;
const labelled = (pattern: RegExp): Test => (a) => a.type === "short_text" && pattern.test(a.label.trim().replace(/[\s*:?]+$/, ""));
const FIRST = labelled(/^first name$/i);
const LAST = labelled(/^(last name|surname|family name)$/i);
const FULL = labelled(/^name$|\b(full|your|participant|attendee|applicant|candidate|guest|contact|lead(er)?)(['’]s)? (full )?name\b/i);

/** The first answer that isn't empty and passes, or none. */
const firstOf = (answers: StoredAnswer[], test: Test) => answers.filter((a) => typeof a.value === "string" && a.value.trim() && test(a)).slice(0, 1);

/** The answers that make up the name: a first and a last name, or a full name, or else a GitHub username. */
function nameIn(answers: StoredAnswer[]): StoredAnswer[] {
  const parts = [...firstOf(answers, FIRST), ...firstOf(answers, LAST)];
  if (parts.length) return parts;
  const full = firstOf(answers, FULL);
  return full.length ? full : firstOf(answers, (a) => a.type === "github_star");
}

const emailIn = (answers: StoredAnswer[]) => [...firstOf(answers, (a) => a.type === "email"), ...firstOf(answers, labelled(/\be-?mail\b/i))].slice(0, 1);
const textOf = (answers: StoredAnswer[]) => answers.map((a) => displayAnswer(a.value).trim()).join(" ");

/** Who sent a response, from the answers that say so. Each part is "" when the form didn't ask. */
export const personOf = (answers: StoredAnswer[]): { name: string; email: string } => ({ name: textOf(nameIn(answers)), email: textOf(emailIn(answers)) });

/** "tags" is for choices. "options" is what there was to choose, when that is few enough for each to have its colour. */
export type Column = { id: string; label: string; type: FieldType; tags?: true; options?: string[] };
const COLOURS = 6;

/** The columns of the table after the first, which says who it is: the name, or else the email address. Questions that only repeat it are left out. */
export function tableColumns(doc: FormDoc, rows: { answers: StoredAnswer[] }[]): Column[] {
  const given = rows.flatMap(({ answers }) => {
    const name = nameIn(answers);
    const who = name.length ? name : emailIn(answers);
    return answers.filter((a) => displayAnswer(a.value)).map((a) => ({ id: a.id, type: a.type, isWho: a.type !== "github_star" && who.includes(a) }));
  });
  return answerColumns(doc, rows).flatMap(({ id, label }): Column[] => {
    const mine = given.filter((a) => a.id === id);
    if (mine.length && mine.every((a) => a.isWho)) return [];
    const field = doc.fields.find((f) => f.id === id);
    const type = field?.type ?? mine[0]?.type ?? "short_text";
    if (type === "consent") return [{ id, label, type, tags: true, options: ["Yes", "No"] }];
    if (!hasOptions(type)) return [{ id, label, type }];
    return [{ id, label, type, tags: true, ...(field && field.options.length <= COLOURS && { options: field.options }) }];
  });
}
