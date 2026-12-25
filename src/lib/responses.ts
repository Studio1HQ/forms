import { isQuestion, type FormDoc, type StoredAnswer } from "./form";

/** Current questions first, then any since-removed ones that still have answers. */
export function answerColumns(doc: FormDoc, rows: { answers: StoredAnswer[] }[]) {
  const columns = new Map<string, string>();
  for (const field of doc.fields) if (isQuestion(field.type)) columns.set(field.id, field.label);
  for (const row of rows) for (const a of row.answers) if (!columns.has(a.id)) columns.set(a.id, a.label);
  return [...columns].map(([id, label]) => ({ id, label }));
}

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
