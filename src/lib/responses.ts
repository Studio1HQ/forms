import { isQuestion, type FormDoc, type StoredAnswer } from "./form";

/** Current questions first, then any since-removed ones that still have answers. */
export function answerColumns(doc: FormDoc, rows: { answers: StoredAnswer[] }[]) {
  const columns = new Map<string, string>();
  for (const field of doc.fields) if (isQuestion(field.type)) columns.set(field.id, field.label);
  for (const row of rows) for (const a of row.answers) if (!columns.has(a.id)) columns.set(a.id, a.label);
  return [...columns].map(([id, label]) => ({ id, label }));
}
